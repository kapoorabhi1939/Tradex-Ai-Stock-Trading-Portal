import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const alice = "11111111-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";
const carol = "33333333-3333-4333-8333-333333333333";

async function setIdentity(db: PGlite, id: string, email: string) {
  await db.exec(
    `set role authenticated; set request.jwt.claim.sub='${id}'; set request.jwt.claim.email='${email}';`,
  );
}

test("V2 membership, forecast-cache and live-admin migration enforces ownership", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated;
      create role anon;
      create schema auth;
      create table auth.users(
        id uuid primary key,
        email text,
        raw_user_meta_data jsonb not null default '{}'::jsonb,
        created_at timestamptz not null default now()
      );
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create function auth.jwt() returns jsonb language sql stable as $$
        select jsonb_build_object('email', nullif(current_setting('request.jwt.claim.email', true), ''))
      $$;
      grant usage on schema public, auth to authenticated, anon;
      grant execute on function auth.uid(), auth.jwt() to authenticated, anon;
      insert into auth.users(id,email,raw_user_meta_data) values
        ('${alice}','admin@example.com','{"display_name":"Alice"}'),
        ('${bob}','member@example.com','{"display_name":"Bob"}');
    `);
    for (const migration of [
      "../supabase/migrations/202609100001_tradex_mvp.sql",
      "../supabase/migrations/202609160001_tradex_v2.sql",
    ]) {
      await db.exec(
        await readFile(new URL(migration, import.meta.url), "utf8"),
      );
    }

    await t.test(
      "existing and newly created users receive Free memberships",
      async () => {
        const existing = await db.query<{ plan: string }>(
          "select plan from memberships order by user_id",
        );
        assert.deepEqual(
          existing.rows.map((row) => row.plan),
          ["free", "free"],
        );
        await db.exec(
          `insert into auth.users(id,email,raw_user_meta_data) values ('${carol}','new@example.com','{"display_name":"Carol"}')`,
        );
        assert.equal(
          (
            await db.query<{ plan: string }>(
              `select plan from memberships where user_id='${carol}'`,
            )
          ).rows[0].plan,
          "free",
        );
        assert.equal(
          (
            await db.query<{ display_name: string }>(
              `select display_name from profiles where id='${carol}'`,
            )
          ).rows[0].display_name,
          "Carol",
        );
      },
    );

    await setIdentity(db, bob, "member@example.com");
    await t.test(
      "members can read only their membership and cannot self-upgrade or forge billing",
      async () => {
        assert.equal(
          (await db.query("select * from memberships")).rows.length,
          1,
        );
        await assert.rejects(db.exec("update memberships set plan='elite'"));
        await assert.rejects(
          db.exec(
            `insert into membership_transactions(user_id,plan,amount_cents,status,provider) values ('${bob}','elite',3999,'succeeded','forged')`,
          ),
        );
        await assert.rejects(db.query("select * from tradex_admins"));
        await assert.rejects(db.query("select * from membership_audit_log"));
        await assert.rejects(db.query("select * from admin_memberships()"));
        assert.equal(
          (await db.query("select * from membership_transactions")).rows.length,
          0,
        );
      },
    );

    await t.test("Free alert limits are enforced in the database", async () => {
      for (const ticker of ["AAPL", "NVDA", "MSFT", "AMZN", "TSLA"]) {
        await db.exec(
          `insert into alert_rules(user_id,ticker,condition_type,threshold) values ('${bob}','${ticker}','price_above',100)`,
        );
      }
      await assert.rejects(
        db.exec(
          `insert into alert_rules(user_id,ticker,condition_type,threshold) values ('${bob}','META','price_above',100)`,
        ),
      );
    });

    await t.test(
      "generation claims prevent simultaneous provider work",
      async () => {
        assert.equal(
          (
            await db.query<{ claim_ai_generation: boolean }>(
              "select claim_ai_generation('AAPL','openai')",
            )
          ).rows[0].claim_ai_generation,
          true,
        );
        assert.equal(
          (
            await db.query<{ claim_ai_generation: boolean }>(
              "select claim_ai_generation('AAPL','openai')",
            )
          ).rows[0].claim_ai_generation,
          false,
        );
        await db.query("select release_ai_generation('AAPL','openai')");
        assert.equal(
          (
            await db.query<{ claim_ai_generation: boolean }>(
              "select claim_ai_generation('AAPL','openai')",
            )
          ).rows[0].claim_ai_generation,
          true,
        );
        await db.query("select release_ai_generation('AAPL','openai')");
      },
    );

    await t.test(
      "forecast recording is owner-scoped, provider-metered, allowance-limited and duplicate-safe",
      async () => {
        const openAI = `select record_ai_forecast('AAPL','openai','2026-09-16T10:00:00Z','{"direction":"bullish"}'::jsonb,'[{"url":"https://example.com"}]'::jsonb,now()+interval '30 minutes') as id`;
        const first = await db.query<{ id: string }>(openAI);
        const duplicate = await db.query<{ id: string }>(openAI);
        assert.equal(first.rows[0].id, duplicate.rows[0].id);
        await db.query(
          `select record_ai_forecast('AAPL','anthropic','2026-09-16T10:00:00Z','{"direction":"neutral"}'::jsonb,'[{"url":"https://example.org"}]'::jsonb,now()+interval '30 minutes')`,
        );
        assert.equal(
          (await db.query("select * from ai_forecasts")).rows.length,
          2,
        );
        const usage = await db.query<{
          provider: string;
          request_count: number;
        }>("select provider,request_count from ai_usage order by provider");
        assert.deepEqual(
          usage.rows.map((row) => [row.provider, Number(row.request_count)]),
          [
            ["anthropic", 1],
            ["openai", 1],
          ],
        );
        await assert.rejects(
          db.query(
            `select record_ai_forecast('MSFT','openai','2026-09-16T10:05:00Z','{"direction":"bullish"}'::jsonb,'[{"url":"https://example.com"}]'::jsonb,now()+interval '30 minutes')`,
          ),
        );
        await setIdentity(db, alice, "admin@example.com");
        assert.equal(
          (await db.query("select * from ai_forecasts")).rows.length,
          0,
        );
        assert.equal((await db.query("select * from ai_usage")).rows.length, 0);
        await setIdentity(db, bob, "member@example.com");
      },
    );

    await t.test(
      "normal and anonymous identities cannot call admin RPCs",
      async () => {
        for (const query of [
          "select admin_overview()",
          "select * from admin_users()",
          `select admin_set_membership('${bob}','pro')`,
        ])
          await assert.rejects(db.query(query));
        await db.exec("reset role; set role anon;");
        await assert.rejects(db.query("select * from memberships"));
        await assert.rejects(db.query("select admin_overview()"));
      },
    );

    await t.test(
      "allowlisted admin can read live counts and assign plans with audit",
      async () => {
        await db.exec(
          "reset role; insert into tradex_admins(email) values ('admin@example.com');",
        );
        await setIdentity(db, alice, "admin@example.com");
        const overview = await db.query<{
          admin_overview: Record<string, number>;
        }>("select admin_overview()");
        assert.equal(Number(overview.rows[0].admin_overview.totalUsers), 3);
        assert.equal(Number(overview.rows[0].admin_overview.activeAlerts), 5);
        assert.equal(
          Number(overview.rows[0].admin_overview.openAIForecasts),
          1,
        );
        assert.equal(
          Number(overview.rows[0].admin_overview.anthropicForecasts),
          1,
        );
        const users = await db.query("select * from admin_users()");
        assert.equal(users.rows.length, 3);
        await db.query(`select admin_set_membership('${bob}','elite')`);
        await db.exec("reset role;");
        assert.equal(
          (
            await db.query<{ plan: string }>(
              `select plan from memberships where user_id='${bob}'`,
            )
          ).rows[0].plan,
          "elite",
        );
        assert.equal(
          (await db.query("select * from membership_audit_log")).rows.length,
          1,
        );
      },
    );
  } finally {
    await db.close();
  }
});
