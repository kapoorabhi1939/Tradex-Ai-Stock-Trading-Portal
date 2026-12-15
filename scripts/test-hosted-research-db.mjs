// Isolated loopback PostgreSQL only. Never loads environment files or remote credentials.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { isolatedSecurityPostgres } from "../tests/security-postgres.mjs";
const db = await isolatedSecurityPostgres(), checks = [];
const owner = (sql, args = []) => db.owner.query(sql, args);
const worker = async (sql, args = []) => (await db.session("service_role", "", sql, args)).rows[0]?.value;
const test = async (name, fn) => { await fn(); checks.push(name); console.log("PASS " + name); };
async function user(plan = "free", status = "active", end = null) {
  const id = randomUUID(); await owner("insert into auth.users(id,email) values($1,$2)", [id, "isolated-" + id + "@local.test"]);
  await owner("update public.memberships set plan=$2,status=$3,current_period_end=$4 where user_id=$1", [id, plan, status, end]); return id;
}
const reserve = (u, id = randomUUID(), model = "research/v1/test-model") => worker("select public.tradex_ai_reserve($1,$2,'AAPL','openai',$3,clock_timestamp(),false) value", [u, id, model]);
const start = (u, id) => worker("select public.tradex_research_start($1,$2) value", [u, id]);
const complete = (u, id, hash = "a".repeat(64)) => worker("select public.tradex_research_complete($1,$2,$3) value", [u, id, hash]);
const budget = u => worker("select public.tradex_ai_budget_status($1) value", [u]);
try {
  await owner(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
  create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
  grant usage on schema auth,public to anon,authenticated,service_role;
  grant execute on function auth.uid(),auth.jwt() to anon,authenticated,service_role;
  alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
  alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
  for (const file of ["202609100001_tradex_mvp.sql", "202609160001_tradex_v2.sql", "202610070001_admin_roles_daily_calls.sql", "202610200001_login_notification_outbox.sql", "202610270001_editorial_support.sql", "202610280001_ai_security_hardening.sql", "202612090001_hosted_research_quota.sql"])
    await owner(await readFile("supabase/migrations/" + file, "utf8"));
  await test("M7 is additive to all six installed migrations; all 23 tables retain RLS", async () => {
    const r = await owner("select count(*)::int n,bool_and(relrowsecurity) rls from pg_class where relnamespace='public'::regnamespace and relkind='r'");
    assert.deepEqual(r.rows[0], { n: 23, rls: true });
  });
  await test("Free quota admits exactly two of 24 simultaneous forecast/research requests", async () => {
    const u = await user();
    const r = await Promise.all(Array.from({ length: 24 }, (_, i) => reserve(u, randomUUID(), i % 2 ? "research/v1/test-model" : "test-model")));
    assert.equal(r.filter(x => x.status === "reserved").length, 2); assert.equal(r.filter(x => x.status === "quota_exhausted").length, 22);
    assert.equal((await budget(u)).reserved, 2);
  });
  await test("successful research completes and charges exactly once under 20 duplicate completions", async () => {
    const u = await user(), id = randomUUID(); assert.equal((await reserve(u, id)).status, "reserved"); assert.equal(await start(u, id), true);
    assert.equal(await start(u, id), false);
    const r = await Promise.all(Array.from({ length: 20 }, () => complete(u, id))); assert.ok(r.every(Boolean));
    assert.equal(await complete(u, id, "b".repeat(64)), false);
    assert.equal((await budget(u)).used, 1); assert.equal((await budget(u)).reserved, 0);
    assert.equal((await owner("select count(*)::int n from public.ai_forecasts where user_id=$1", [u])).rows[0].n, 0);
  });
  await test("research completion cannot forge a forecast reservation or steal another account", async () => {
    const u = await user(), v = await user(), id = randomUUID(); await reserve(u, id, "ordinary-forecast-model");
    assert.equal(await start(u, id), false); assert.equal(await complete(u, id), false); assert.equal(await complete(v, id), false);
    assert.equal((await budget(u)).reserved, 1);
    await assert.rejects(complete(u, id, "invalid"), e => e.code === "22023");
  });
  await test("ambiguous provider failures and expired started work consume once; unused reservations refund once", async () => {
    const u = await user(), id = randomUUID(); await reserve(u, id); await start(u, id);
    await owner("update public.ai_forecast_reservations set expires_at=clock_timestamp()-interval '1 second' where id=$1", [id]);
    assert.equal((await budget(u)).used, 1); assert.equal((await budget(u)).used, 1); assert.equal(await complete(u, id), false);
    const unused = randomUUID(); await reserve(u, unused);
    await worker("select public.tradex_ai_fail($1,$2,'confirmed') value", [u, unused]);
    await worker("select public.tradex_ai_fail($1,$2,'confirmed') value", [u, unused]);
    assert.equal((await budget(u)).used, 1); assert.equal((await budget(u)).reserved, 0);
    const failed = randomUUID(); await reserve(u, failed); await start(u, failed);
    await worker("select public.tradex_ai_fail($1,$2,'ambiguous') value", [u, failed]);
    await worker("select public.tradex_ai_fail($1,$2,'ambiguous') value", [u, failed]); assert.equal((await budget(u)).used, 2);
  });
  await test("Plus remains ten; expired and inactive paid memberships fall back to Free two", async () => {
    for (const [plan, status, end, limit] of [["plus", "active", null, 10], ["elite", "canceled", null, 2], ["pro", "active", "2020-01-01", 2]]) {
      const u = await user(plan, status, end);
      const r = await Promise.all(Array.from({ length: limit + 3 }, () => reserve(u)));
      assert.equal(r.filter(x => x.status === "reserved").length, limit); assert.equal((await budget(u)).allowance, limit);
    }
  });
  await test("PUBLIC, anonymous and ordinary members cannot invoke the research worker functions", async () => {
    const u = await user();
    for (const role of ["anon", "authenticated"]) for (const sql of ["select public.tradex_research_start($1,$2)", "select public.tradex_research_complete($1,$2,'" + "a".repeat(64) + "')"])
      await assert.rejects(db.session(role, u, sql, [u, randomUUID()]), e => e.code === "42501");
    const rows = (await owner("select p.prosecdef, p.proconfig,has_function_privilege('service_role',p.oid,'EXECUTE') worker,exists(select 1 from aclexplode(p.proacl) a where a.grantee=0 and a.privilege_type='EXECUTE') public_execute from pg_proc p where p.proname in ('tradex_research_start','tradex_research_complete')")).rows;
    assert.equal(rows.length, 2); assert.ok(rows.every(r => r.prosecdef && r.worker && !r.public_execute && r.proconfig.includes('search_path=""')));
  });
  await writeFile(db.base + "/hosted-research-results.json", JSON.stringify({ status: "PASS", database: "isolated loopback PostgreSQL", checks, noRemoteAccess: true, noProviderCalls: true }, null, 2));
  console.log(JSON.stringify({ result: "PASS", checks: checks.length, artifacts: db.base }));
} finally { await db.close(); }
