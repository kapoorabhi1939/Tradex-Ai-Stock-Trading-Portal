import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { callFields, callMutation } from "../lib/daily-calls";
import { loginDestination } from "../lib/validation";
const admin = "11111111-1111-4111-8111-111111111111";
const member = "22222222-2222-4222-8222-222222222222";
const newcomer = "33333333-3333-4333-8333-333333333333";

function form() {
  const f = new FormData();
  Object.entries({
    symbol: "aapl",
    title: "Breakout plan",
    direction: "long",
    entry_price_low: "100",
    entry_price_high: "102",
    target_price: "110",
    secondary_target_price: "115",
    stop_loss: "95",
    confidence: "70",
    notes: "Wait for confirmation.",
    status: "active",
    operation: "save",
  }).forEach(([k, v]) => f.set(k, v));
  return f;
}
test("Daily Call validation rejects invalid levels, directions, precision, status and confidence", () => {
  const f = form();
  assert.equal(callFields(f).symbol, "AAPL");
  assert.equal(callFields(f).published, false);
  f.set("published", "on");
  assert.equal(callFields(f).published, true);
  for (const [key, value] of [
    ["entry_price_high", "99"],
    ["target_price", "101"],
    ["stop_loss", "100"],
    ["confidence", "70.5"],
    ["confidence", "101"],
    ["status", "fake"],
    ["direction", "neutral"],
    ["symbol", "<script>"],
    ["entry_price_low", "100.0000001"],
  ]) {
    const invalid = form();
    invalid.set(key, value);
    assert.throws(() => callFields(invalid), key);
  }
  const short = form();
  short.set("direction", "short");
  short.set("target_price", "90");
  short.set("secondary_target_price", "85");
  short.set("stop_loss", "105");
  assert.equal(callFields(short).direction, "short");
  short.set("secondary_target_price", "");
  short.set("confidence", "");
  assert.equal(callFields(short).confidence, null);
  const zero = form();
  zero.set("confidence", "0");
  assert.equal(callFields(zero).confidence, 0);
  assert.throws(() => callMutation(new FormData()));
  const deletion = new FormData();
  deletion.set("operation", "delete");
  assert.throws(() => callMutation(deletion));
  assert.equal(loginDestination("/calls", false), "/calls");
  assert.equal(loginDestination("/admin/daily-calls", false), "/dashboard");
  assert.equal(
    loginDestination("/admin/daily-calls", true),
    "/admin/daily-calls",
  );
});

test("Daily Calls migration executes and enforces roles, publication isolation and CRUD", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated;create role anon;create schema auth;
      create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email',nullif(current_setting('request.jwt.claim.email',true),'')) $$;
      grant usage on schema auth,public to authenticated,anon;
      grant execute on function auth.uid(),auth.jwt() to authenticated,anon;
      insert into auth.users(id,email) values ('${admin}','admin@example.com'),('${member}','member@example.com');
    `);
    for (const filename of [
      "202609100001_tradex_mvp.sql",
      "202609160001_tradex_v2.sql",
    ])
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + filename, import.meta.url),
          "utf8",
        ),
      );
    await db.exec(
      "insert into tradex_admins(email) values ('admin@example.com')",
    );
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/202610070001_admin_roles_daily_calls.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const identity = async (id: string, email = "member@example.com") =>
      db.exec(
        `reset role;set role authenticated;set request.jwt.claim.sub='${id}';set request.jwt.claim.email='${email}';`,
      );
    await t.test(
      "existing admins preserved and signup metadata cannot grant roles",
      async () => {
        assert.deepEqual(
          (
            await db.query<Record<string, unknown>>(
              "select role from user_roles order by user_id",
            )
          ).rows.map((r) => r.role),
          ["admin", "user"],
        );
        await db.exec(
          `insert into auth.users(id,email,raw_user_meta_data) values ('${newcomer}','new@example.com','{"role":"admin"}')`,
        );
        assert.equal(
          (
            await db.query<Record<string, unknown>>(
              `select role from user_roles where user_id='${newcomer}'`,
            )
          ).rows[0].role,
          "user",
        );
        await identity(member, "admin@example.com");
        assert.equal(
          (await db.query<Record<string, unknown>>("select tradex_is_admin()"))
            .rows[0].tradex_is_admin,
          false,
        );
        assert.equal(
          (await db.query<Record<string, unknown>>("select * from user_roles"))
            .rows.length,
          1,
        );
        await assert.rejects(db.exec("update user_roles set role='admin'"));
        await assert.rejects(
          db.exec(
            `insert into user_roles(user_id,role) values ('${member}','admin')`,
          ),
        );
        await assert.rejects(db.exec("delete from user_roles"));
        await assert.rejects(
          db.query<Record<string, unknown>>("select admin_overview()"),
        );
      },
    );
    let callId = "";
    await t.test(
      "admin can create a private draft and edit twice with saved values",
      async () => {
        await identity(admin);
        assert.equal(
          (await db.query<Record<string, unknown>>("select tradex_is_admin()"))
            .rows[0].tradex_is_admin,
          true,
        );
        callId = String(
          (
            await db.query<
              Record<string, unknown>
            >(`insert into daily_calls(symbol,title,direction,entry_price_low,entry_price_high,target_price,stop_loss,created_by)
      values ('AAPL','Test call','long',100,102,110,95,'${member}') returning id,created_by`)
          ).rows[0].id,
        );
        assert.equal(
          (
            await db.query<Record<string, unknown>>(
              "select created_by from daily_calls",
            )
          ).rows[0].created_by,
          admin,
        );
        for (const target of [112, 114]) {
          await db.exec(
            `update daily_calls set target_price=${target} where id='${callId}'`,
          );
          assert.equal(
            Number(
              (
                await db.query<Record<string, unknown>>(
                  `select target_price from daily_calls where id='${callId}'`,
                )
              ).rows[0].target_price,
            ),
            target,
          );
        }
        await assert.rejects(
          db.exec(`update daily_calls set created_by='${member}'`),
        );
        await assert.rejects(db.exec("update daily_calls set target_price=90"));
        await assert.rejects(db.exec("update daily_calls set confidence=101"));
        await assert.rejects(db.exec("update daily_calls set status='fake'"));
      },
    );
    await t.test(
      "member cannot read drafts, write calls or invoke admin RPCs",
      async () => {
        await identity(member);
        assert.equal(
          (await db.query<Record<string, unknown>>("select * from daily_calls"))
            .rows.length,
          0,
        );
        await assert.rejects(
          db.exec(
            `insert into daily_calls(symbol,title,direction,entry_price_low,entry_price_high,target_price,stop_loss,created_by) values ('MSFT','Forged','long',100,102,110,95,'${member}')`,
          ),
        );
        assert.equal(
          (
            await db.query<Record<string, unknown>>(
              "update daily_calls set published=true returning id",
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await db.query<Record<string, unknown>>(
              "delete from daily_calls returning id",
            )
          ).rows.length,
          0,
        );
        await assert.rejects(
          db.query<Record<string, unknown>>("select * from admin_users()"),
        );
      },
    );
    await t.test(
      "publishing exposes calls and manual statuses; member cannot change published records",
      async () => {
        await identity(admin);
        await db.exec(
          `update daily_calls set published=true where id='${callId}'`,
        );
        await identity(member);
        assert.equal(
          (await db.query<Record<string, unknown>>("select * from daily_calls"))
            .rows.length,
          1,
        );
        assert.equal(
          (
            await db.query<Record<string, unknown>>(
              "update daily_calls set target_price=999 returning id",
            )
          ).rows.length,
          0,
        );
        assert.equal(
          (
            await db.query<Record<string, unknown>>(
              "delete from daily_calls returning id",
            )
          ).rows.length,
          0,
        );
        for (const status of [
          "target_hit",
          "stop_loss_hit",
          "closed",
          "expired",
        ]) {
          await identity(admin);
          await db.exec(
            `update daily_calls set status='${status}' where id='${callId}'`,
          );
          await identity(member);
          assert.equal(
            (
              await db.query<Record<string, unknown>>(
                "select status from daily_calls",
              )
            ).rows[0].status,
            status,
          );
        }
      },
    );
    await t.test(
      "unpublishing hides a call and admin deletion persists",
      async () => {
        await identity(admin);
        await db.exec(
          `update daily_calls set published=false where id='${callId}'`,
        );
        await identity(member);
        assert.equal(
          (await db.query<Record<string, unknown>>("select * from daily_calls"))
            .rows.length,
          0,
        );
        await identity(admin);
        await db.exec(`delete from daily_calls where id='${callId}'`);
        assert.equal(
          (await db.query<Record<string, unknown>>("select * from daily_calls"))
            .rows.length,
          0,
        );
        await db.exec(
          `reset role;update user_roles set role='user' where user_id='${admin}'`,
        );
        await identity(admin);
        assert.equal(
          (await db.query<Record<string, unknown>>("select tradex_is_admin()"))
            .rows[0].tradex_is_admin,
          false,
        );
        await assert.rejects(
          db.query<Record<string, unknown>>("select admin_overview()"),
        );
      },
    );
    await t.test(
      "anonymous callers have no table or admin-function access",
      async () => {
        await db.exec("reset role;set role anon;");
        await assert.rejects(
          db.query<Record<string, unknown>>("select * from daily_calls"),
        );
        await assert.rejects(
          db.query<Record<string, unknown>>("select * from user_roles"),
        );
        await assert.rejects(
          db.query<Record<string, unknown>>("select tradex_is_admin()"),
        );
      },
    );
  } finally {
    await db.close();
  }
});
