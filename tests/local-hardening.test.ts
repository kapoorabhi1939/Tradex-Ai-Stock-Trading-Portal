import test from "node:test";
import assert from "node:assert/strict";
import { localDatabase, localIdentity, qaIds } from "./local-database";

test("optional local database hardening preserves legacy fixture mode and migration dependencies", async () => {
  await assert.rejects(
    localDatabase({ includeNew: false, includeHardening: true }),
    /requires all five/,
  );
  const db = await localDatabase();
  try {
    assert.equal(
      (await db.query<{ name: string | null }>(
        "select to_regclass('public.ai_forecast_reservations')::text name",
      )).rows[0].name,
      null,
    );
    await localIdentity(db, qaIds.member);
    assert.equal(
      (await db.query<{ allowed: boolean }>(
        "select has_function_privilege(current_user,'public.claim_ai_generation(text,text)','EXECUTE') allowed",
      )).rows[0].allowed,
      true,
    );
  } finally {
    await db.close();
  }
});

test("six-migration local fixtures enforce worker RPC, provenance and user-role restrictions", async () => {
  const db = await localDatabase({ includeHardening: true });
  try {
    assert.equal(
      (await db.query<{ count: number }>(
        "select count(*)::integer count from pg_class where relnamespace='public'::regnamespace and relkind='r' and relrowsecurity",
      )).rows[0].count,
      23,
    );
    await localIdentity(db, qaIds.member);
    assert.equal(
      (await db.query<{ role: string }>("select auth.jwt()->>'role' role"))
        .rows[0].role,
      "authenticated",
    );
    for (const sql of [
      "select public.claim_ai_generation('AAPL','openai')",
      "select public.record_ai_forecast('AAPL','openai',now(),'{}','[]',now()+interval '1 hour')",
      `select public.tradex_ai_reserve('${qaIds.member}','55555555-5555-4555-8555-555555555555','AAPL','openai','isolated-model',now(),false)`,
      `select public.tradex_ai_budget_status('${qaIds.member}')`,
      "select * from public.ai_security_policy",
      "update public.user_roles set role='admin'",
      "update public.memberships set plan='elite'",
    ])
      await assert.rejects(db.query(sql), (error: { code?: string }) =>
        error.code === "42501",
      );
    await localIdentity(db, "", "anon");
    await assert.rejects(
      db.query(`select public.tradex_ai_budget_status('${qaIds.member}')`),
      (error: { code?: string }) => error.code === "42501",
    );
    await assert.rejects(localIdentity(db, qaIds.member, "postgres"));
  } finally {
    await db.close();
  }
});

test("six-migration fixture service role can reserve quota while user reads remain isolated", async () => {
  const db = await localDatabase({ includeHardening: true });
  try {
    await localIdentity(db, "", "service_role");
    assert.equal(
      (await db.query<{ role: string }>("select auth.jwt()->>'role' role"))
        .rows[0].role,
      "service_role",
    );
    const reserved = await db.query<{ value: { status: string } }>(
      "select public.tradex_ai_reserve($1,$2,'AAPL','openai','isolated-model',now(),false) value",
      [qaIds.member, "55555555-5555-4555-8555-555555555555"],
    );
    assert.equal(reserved.rows[0].value.status, "reserved");
    await localIdentity(db, qaIds.member);
    assert.equal(
      (await db.query<{ reserved: number }>(
        "select reserved from public.ai_quota_accounts",
      )).rows[0].reserved,
      1,
    );
    await localIdentity(db, qaIds.other);
    assert.equal(
      (await db.query("select * from public.ai_quota_accounts")).rows.length,
      0,
    );
    await localIdentity(db, qaIds.admin);
    assert.equal(
      (await db.query<{ value: boolean }>("select public.tradex_is_admin() value"))
        .rows[0].value,
      true,
    );
  } finally {
    await db.close();
  }
});
