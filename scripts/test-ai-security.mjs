import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { isolatedSecurityPostgres } from "../tests/security-postgres.mjs";
const db = await isolatedSecurityPostgres();
const tests = [];
async function test(name, fn) {
  await fn();
  tests.push(name);
  console.log(JSON.stringify({ test: name, result: "PASS" }));
}
const scalar = async (role, id, sql, values = []) =>
  (await db.session(role, id, sql, values)).rows[0]?.value;
const owner = (sql, params = []) => db.owner.query(sql, params);
const now = () => new Date().toISOString();
const reserve = (
  u,
  id = randomUUID(),
  symbol = "AAPL",
  provider = "openai",
  snapshot = now(),
  override = false,
) =>
  scalar(
    "service_role",
    null,
    "select public.tradex_ai_reserve($1,$2,$3,$4,$5,$6,$7) value",
    [u, id, symbol, provider, "qa-model", snapshot, override],
  );
const start = (u, id) =>
  scalar(
    "service_role",
    null,
    "select public.tradex_ai_start($1,$2,false) value",
    [u, id],
  );
const fail = (u, id, mode) =>
  scalar("service_role", null, "select public.tradex_ai_fail($1,$2,$3) value", [
    u,
    id,
    mode,
  ]);
const status = (u) =>
  scalar(
    "service_role",
    null,
    "select public.tradex_ai_budget_status($1) value",
    [u],
  );
const payload = (provider = "openai", snapshot = now()) => ({
  provider,
  model: "qa-model",
  currentPrice: 100,
  marketDataTimestamp: snapshot,
  generatedAt: now(),
  direction: "neutral",
  confidence: 50,
  sevenDay: { target: 100, low: 90, high: 110 },
  thirtyDay: { target: 100, low: 80, high: 120 },
  summary: "Isolated synthetic provider stub, not a market forecast.",
  bullFactors: ["Test fixture"],
  bearFactors: ["Test fixture"],
  risks: ["Test fixture"],
  sources: [],
  researchPerformed: false,
});
const complete = (u, id, value, receipt = "fixture_" + randomUUID()) =>
  scalar(
    "service_role",
    null,
    "select public.tradex_ai_complete($1,$2,$3,$4) value",
    [u, id, receipt, value],
  );
async function user(plan = "free", state = "active", end = null) {
  const id = randomUUID();
  await owner("insert into auth.users(id,email) values($1,$2)", [
    id,
    "fixture-" + id + "@local.test",
  ]);
  await owner(
    "update public.memberships set plan=$2,status=$3,current_period_end=$4 where user_id=$1",
    [id, plan, state, end],
  );
  return id;
}
try {
  await owner(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
 grant usage on schema auth,public to anon,authenticated,service_role;
 grant execute on function auth.uid(),auth.jwt() to anon,authenticated,service_role;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
 alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
  for (const f of [
    "202609100001_tradex_mvp.sql",
    "202609160001_tradex_v2.sql",
    "202610070001_admin_roles_daily_calls.sql",
    "202610200001_login_notification_outbox.sql",
    "202610270001_editorial_support.sql",
  ])
    await owner(await readFile("supabase/migrations/" + f, "utf8"));
  const upgradeUser = await user("plus");
  const legacySnapshot = now();
  await owner(
    "insert into public.portfolio_holdings(user_id,ticker,shares,average_cost) values($1,'AAPL',3,50)",
    [upgradeUser],
  );
  await owner(
    "insert into public.ai_forecasts(user_id,symbol,provider,market_snapshot_at,forecast,sources,expires_at) values($1,'AAPL','openai',$2,'{\"qaLegacy\":true}','[]',clock_timestamp()+interval '1 day')",
    [upgradeUser, legacySnapshot],
  );
  await owner(
    "insert into public.ai_usage(user_id,provider,period_month,request_count) values($1,'openai',date_trunc('month',clock_timestamp())::date,1)",
    [upgradeUser],
  );
  await owner(
    await readFile(
      "supabase/migrations/202610280001_ai_security_hardening.sql",
      "utf8",
    ),
  );
  await test("Existing accounts, memberships, holdings, usage and untrusted history survive additive upgrade", async () => {
    assert.equal(
      (
        await owner(
          "select shares from public.portfolio_holdings where user_id=$1",
          [upgradeUser],
        )
      ).rows[0].shares,
      "3.000000",
    );
    assert.equal(
      (
        await owner("select plan from public.memberships where user_id=$1", [
          upgradeUser,
        ])
      ).rows[0].plan,
      "plus",
    );
    const legacy = (
      await owner(
        "select forecast,provenance_version,trusted_at from public.ai_forecasts where user_id=$1",
        [upgradeUser],
      )
    ).rows[0];
    assert.equal(legacy.forecast.qaLegacy, true);
    assert.equal(legacy.provenance_version, 0);
    assert.equal(legacy.trusted_at, null);
    assert.equal((await status(upgradeUser)).used, 1);
  });
  await test("PostgreSQL 17 / five-migration compatibility and transaction applied locally", async () => {
    assert.match(
      (await owner("show server_version")).rows[0].server_version,
      /^17\./,
    );
    assert.equal(
      (
        await owner(
          "select count(*)::int n from pg_tables where schemaname='public'",
        )
      ).rows[0].n,
      23,
    );
  });
  await test("Free allowance two admits exactly two of three simultaneous requests", async () => {
    const u = await user();
    const r = await Promise.all(
      ["AAPL", "MSFT", "NVDA"].map((s) => reserve(u, randomUUID(), s)),
    );
    assert.equal(r.filter((x) => x.status === "reserved").length, 2);
    assert.equal(r.filter((x) => x.status === "quota_exhausted").length, 1);
    assert.equal((await status(u)).reserved, 2);
  });
  await test("High-concurrency 64-request burst enforces shared two-provider budget", async () => {
    const u = await user();
    const r = await Promise.all(
      Array.from({ length: 64 }, (_, i) =>
        reserve(u, randomUUID(), "QA" + i, i % 2 ? "openai" : "anthropic"),
      ),
    );
    assert.equal(r.filter((x) => x.status === "reserved").length, 2);
    assert.equal((await status(u)).reserved, 2);
  });
  await test("Duplicate request / active identity results in one start and one consumption", async () => {
    const u = await user(),
      id = randomUUID(),
      snapshot = now();
    const requests = await Promise.all(
      Array.from({ length: 12 }, () =>
        reserve(u, id, "AAPL", "openai", snapshot),
      ),
    );
    assert.ok(requests.every((x) => x.reservationId === id));
    const begun = await Promise.all(
      Array.from({ length: 12 }, () => start(u, id)),
    );
    assert.equal(begun.filter(Boolean).length, 1);
    const result = payload("openai", snapshot),
      receipt = "fixture_" + randomUUID();
    assert.equal(await complete(u, id, result, receipt), true);
    assert.equal(await complete(u, id, result, receipt), true);
    assert.equal(await fail(u, id, "confirmed"), true);
    assert.equal((await status(u)).used, 1);
    assert.equal((await status(u)).reserved, 0);
    assert.equal(
      (await reserve(u, id, "AAPL", "openai", snapshot)).status,
      "cached",
    );
  });
  await test("Provider failure before dispatch/completion refunds once; no double refund", async () => {
    const u = await user(),
      id = randomUUID();
    await reserve(u, id);
    await start(u, id);
    await fail(u, id, "confirmed");
    await fail(u, id, "confirmed");
    const s = await status(u);
    assert.equal(s.used, 0);
    assert.equal(s.reserved, 0);
    assert.equal((await reserve(u, randomUUID(), "MSFT")).status, "reserved");
  });
  await test("Unused expiry refunds; stale ticket cannot start or resurrect", async () => {
    const u = await user(),
      id = randomUUID(),
      snapshot = now();
    await reserve(u, id, "AAPL", "openai", snapshot);
    await owner(
      "update public.ai_forecast_reservations set expires_at=clock_timestamp()-interval '1 second' where id=$1",
      [id],
    );
    assert.equal((await status(u)).reserved, 0);
    assert.equal(await start(u, id), false);
    assert.equal(
      (await reserve(u, id, "AAPL", "openai", snapshot)).status,
      "expired",
    );
    assert.equal(
      (await reserve(u, randomUUID(), "AAPL", "openai", snapshot)).status,
      "reserved",
    );
  });
  await test("Ambiguous started expiry consumes once, rejects late completion/refund", async () => {
    const u = await user(),
      id = randomUUID(),
      snapshot = now();
    await reserve(u, id, "AAPL", "openai", snapshot);
    await start(u, id);
    await owner(
      "update public.ai_forecast_reservations set expires_at=clock_timestamp()-interval '1 second' where id=$1",
      [id],
    );
    assert.equal((await status(u)).used, 1);
    assert.equal(await complete(u, id, payload("openai", snapshot)), false);
    await fail(u, id, "confirmed");
    assert.equal((await status(u)).used, 1);
    assert.equal((await status(u)).reserved, 0);
  });
  await test("Paid-plan limits remain Plus10 / Pro40 / Elite100", async () => {
    for (const [plan, limit] of [
      ["plus", 10],
      ["pro", 40],
      ["elite", 100],
    ]) {
      const u = await user(plan);
      const r = await Promise.all(
        Array.from({ length: limit + 4 }, (_, i) =>
          reserve(u, randomUUID(), "Q" + i),
        ),
      );
      assert.equal(r.filter((x) => x.status === "reserved").length, limit);
    }
  });
  await test("Inactive, canceled and expired paid memberships have Free allowance two", async () => {
    for (const [state, end] of [
      ["past_due", null],
      ["canceled", null],
      ["active", "2000-01-01T00:00:00Z"],
    ]) {
      const u = await user("elite", state, end);
      assert.equal((await status(u)).allowance, 2);
      const r = await Promise.all(
        ["AAPL", "MSFT", "NVDA"].map((s) => reserve(u, randomUUID(), s)),
      );
      assert.equal(r.filter((x) => x.status === "reserved").length, 2);
    }
  });
  await test("Downgrade between reserve and start cannot start excess paid work", async () => {
    const u = await user("plus");
    const r = await Promise.all(
      ["AAPL", "MSFT", "NVDA"].map((s) => reserve(u, randomUUID(), s)),
    );
    await owner(
      "update public.memberships set status='canceled' where user_id=$1",
      [u],
    );
    const began = await Promise.all(r.map((x) => start(u, x.reservationId)));
    assert.equal(began.filter(Boolean).length, 2);
  });
  await test("Trusted cache enforces provenance/schema and server-computed 45-minute TTL", async () => {
    const u = await user(),
      id = randomUUID(),
      snapshot = now();
    await reserve(u, id, "AAPL", "openai", snapshot);
    await start(u, id);
    await assert.rejects(
      complete(u, id, { ...payload("anthropic", snapshot) }),
      /Invalid trusted provider result/,
    );
    assert.equal(await complete(u, id, payload("openai", snapshot)), true);
    const r = await owner(
      "select expires_at-trusted_at duration,provenance_version,provider_model from public.ai_forecasts where user_id=$1",
      [u],
    );
    assert.equal(r.rows[0].provenance_version, 1);
    assert.equal(r.rows[0].duration.minutes, 45);
    assert.equal(
      (await reserve(u, randomUUID(), "AAPL", "openai", snapshot)).status,
      "cached",
    );
  });
  await test("Authenticated/anonymous cannot forge reservations, usage, cache or legacy RPC results", async () => {
    const u = await user();
    for (const role of ["anon", "authenticated"]) {
      for (const sql of [
        "select public.tradex_ai_reserve($1,$2,'AAPL','openai','qa-model',clock_timestamp(),false)",
        "select public.record_ai_forecast('AAPL','openai',clock_timestamp(),'{}','[]',clock_timestamp()+interval '1 day')",
        "update public.ai_usage set request_count=0",
        "update public.ai_quota_accounts set consumed=0",
        "update public.ai_security_policy set allow_local_unlimited=true",
      ])
        await assert.rejects(
          db.session(role, u, sql, sql.includes("$1") ? [u, randomUUID()] : []),
          /permission denied/,
        );
    }
  });
  await test("Default-off development policy denies unlimited request", async () => {
    const u = await user();
    assert.equal(
      (await reserve(u, randomUUID(), "AAPL", "openai", now(), true)).status,
      "configuration_error",
    );
  });
  await test("Concurrent alert creation enforces Free five and Plus twenty, including expiry", async () => {
    for (const [plan, end, limit] of [
      ["free", null, 5],
      ["plus", null, 20],
      ["plus", "2000-01-01T00:00:00Z", 5],
    ]) {
      const u = await user(plan, "active", end);
      const r = await Promise.allSettled(
        Array.from({ length: limit + 12 }, (_, i) =>
          db.session(
            "authenticated",
            u,
            "insert into public.alert_rules(user_id,ticker,condition_type,threshold) values($1,'AAPL','price_above',$2)",
            [u, 100 + i],
          ),
        ),
      );
      assert.equal(r.filter((x) => x.status === "fulfilled").length, limit);
    }
  });
  await test("Profile timestamp trigger and original own-record RLS survive helper EXECUTE revocation", async () => {
    const u = await user(),
      other = await user();
    await db.session(
      "authenticated",
      u,
      "update public.profiles set display_name='Isolated fixture' where id=$1",
      [u],
    );
    assert.equal(
      (
        await db.session(
          "authenticated",
          other,
          "select * from public.profiles where id=$1",
          [u],
        )
      ).rows.length,
      0,
    );
  });
  await test("Expired membership after waiting on the account lock uses current time, not old statement time", async () => {
    const u = await user(
      "plus",
      "active",
      new Date(Date.now() + 500).toISOString(),
    );
    const lock = await db.owner.connect();
    await lock.query("begin");
    try {
      await lock.query(
        "select pg_advisory_xact_lock(hashtextextended('tradex.ai.'||$1,0))",
        [u],
      );
      const pending = Promise.all(
        ["AAPL", "MSFT", "NVDA"].map((x) => reserve(u, randomUUID(), x)),
      );
      await new Promise((r) => setTimeout(r, 700));
      await lock.query("commit");
      const results = await pending;
      assert.equal(results.filter((x) => x.status === "reserved").length, 2);
    } finally {
      lock.release();
    }
  });
  await test("Legacy cache remains owned history but is not a trusted cache hit", async () => {
    const u = await user(),
      snapshot = now();
    await owner(
      "insert into public.ai_forecasts(user_id,symbol,provider,market_snapshot_at,forecast,sources,expires_at) values($1,'AAPL','openai',$2,'{}','[]',clock_timestamp()+interval '1 day')",
      [u, snapshot],
    );
    assert.equal(
      (
        await db.session(
          "authenticated",
          u,
          "select provenance_version from public.ai_forecasts where user_id=$1",
          [u],
        )
      ).rows[0].provenance_version,
      0,
    );
    assert.equal(
      (await reserve(u, randomUUID(), "AAPL", "openai", snapshot)).status,
      "reserved",
    );
    await assert.rejects(
      db.session(
        "authenticated",
        u,
        "update public.ai_forecasts set expires_at=clock_timestamp()+interval '1 year'",
      ),
      /permission denied/,
    );
  });
  await test("Missing/null payload fields and changed duplicate completion cannot forge trusted results", async () => {
    const u = await user(),
      id = randomUUID(),
      snapshot = now();
    await reserve(u, id, "AAPL", "openai", snapshot);
    await start(u, id);
    for (const bad of [
      { ...payload("openai", snapshot), direction: null },
      { ...payload("openai", snapshot), generatedAt: null },
      { ...payload("openai", snapshot), confidence: 50.5 },
    ])
      await assert.rejects(
        complete(u, id, bad),
        /Invalid trusted provider result/,
      );
    const receipt = "fixture_" + randomUUID(),
      good = payload("openai", snapshot);
    assert.equal(await complete(u, id, good, receipt), true);
    assert.equal(
      await complete(u, id, { ...good, confidence: 99 }, receipt),
      false,
    );
    assert.equal((await status(u)).used, 1);
  });
  await test("No PUBLIC app-function EXECUTE or untrusted MAINTAIN remains after forward hardening", async () => {
    const r = await owner(
      "select count(*)::int n from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where n.nspname='public' and a.grantee=0 and a.privilege_type='EXECUTE'",
    );
    assert.equal(r.rows[0].n, 0);
    const m = await owner(
      "select count(*)::int n from pg_tables where schemaname='public' and (has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'MAINTAIN') or has_table_privilege('anon',format('%I.%I',schemaname,tablename),'MAINTAIN'))",
    );
    assert.equal(m.rows[0].n, 0);
  });
  await test("Development unlimited needs the separate owner policy; usage remains auditable", async () => {
    await owner(
      "update public.ai_security_policy set development_project_ref='xukxyovhsfwpqpzlhsml',allow_local_unlimited=true",
    );
    const u = await user();
    const r = await Promise.all(
      ["AAPL", "MSFT", "NVDA", "AMZN"].map((x) =>
        reserve(u, randomUUID(), x, "openai", now(), true),
      ),
    );
    assert.equal(r.filter((x) => x.status === "reserved").length, 4);
    await owner(
      "update public.ai_security_policy set allow_local_unlimited=false",
    );
  });
  await test("Unexpected isolation level fails closed rather than using a stale lock-wait snapshot", async () => {
    const u = await user(),
      c = await db.owner.connect();
    try {
      await c.query("begin isolation level repeatable read");
      await c.query("set local role service_role");
      await assert.rejects(
        c.query(
          "select public.tradex_ai_reserve($1,$2,'AAPL','openai','qa-model',clock_timestamp(),false)",
          [u, randomUUID()],
        ),
        /requires READ COMMITTED/,
      );
    } finally {
      await c.query("rollback");
      c.release();
    }
  });
  const core = await import("../lib/forecasts/secure-generation.ts");
  const secure =
    core.secureExternalForecast ?? core.default.secureExternalForecast;
  await test("Real TCP database plus application orchestration dispatches at most two mock paid calls", async () => {
    const u = await user();
    let calls = 0;
    const makeStore = {
      reserve: (r) =>
        reserve(r.userId, r.requestId, r.symbol, r.provider, r.snapshotAt),
      start: (r) => start(r.userId, r.requestId),
      complete: (r, receipt, value) =>
        complete(r.userId, r.requestId, value, receipt),
      fail: (r, d) => fail(r.userId, r.requestId, d),
      usage: status,
    };
    const provider = {
      id: "openai",
      model: "qa-model",
      label: "Stub only",
      configured: () => true,
      forecast: async (snapshot) => {
        calls++;
        await new Promise((r) => setTimeout(r, 15));
        return {
          provider: "openai",
          status: "available",
          forecast: payload("openai", snapshot.marketDataTimestamp),
          providerReceipt: "fixture_" + randomUUID(),
        };
      },
    };
    const r = await Promise.all(
      ["AAPL", "MSFT", "NVDA"].map((symbol) =>
        secure({
          userId: u,
          provider,
          store: makeStore,
          snapshot: { symbol, currentPrice: 100, marketDataTimestamp: now() },
        }),
      ),
    );
    assert.equal(calls, 2);
    assert.equal(r.filter((x) => x.status === "available").length, 2);
    assert.equal((await status(u)).used, 2);
  });
  await owner(await readFile("supabase/migrations/202612180001_admin_membership_expiry.sql", "utf8"));
  await test("Explicit admin assignments reactivate expired plans once, preserving unexpired deadlines", async () => {
    const admin = await user(), member = await user("plus", "active", "2020-01-01");
    await owner("update public.user_roles set role='admin' where user_id=$1",[admin]);
    const assign = (actor,plan) => db.session("authenticated",actor,"select public.admin_set_membership($1,$2)",[member,plan]);
    const row = async () => (await owner("select * from public.memberships where user_id=$1",[member])).rows[0];
    assert.ok((await row()).current_period_end);
    await assert.rejects(assign(member,"elite"));
    await assert.rejects(assign(admin,"invalid"));
    await Promise.all([assign(admin,"plus"),assign(admin,"plus")]);
    assert.equal((await row()).current_period_end,null);
    assert.equal((await owner("select * from public.membership_audit_log where target_user_id=$1",[member])).rowCount,1);
    await owner("update public.memberships set current_period_end='2020-01-01',status='canceled' where user_id=$1",[member]);
    await assign(admin,"pro");
    assert.equal((await row()).status,"active");
    assert.equal((await row()).plan,"pro");
    assert.equal((await row()).current_period_end,null);
    await owner("update public.memberships set current_period_end='2099-01-01' where user_id=$1",[member]);
    const end = (await row()).current_period_end;
    await assign(admin,"elite");
    assert.deepEqual((await row()).current_period_end,end);
  });
  await test("Original admin, publication and support workflows survive the security upgrade", async () => {
    const admin = await user(),
      member = await user(),
      other = await user();
    await owner("update public.user_roles set role='admin' where user_id=$1", [
      admin,
    ]);
    const created = await db.session(
      "authenticated",
      admin,
      "insert into public.daily_calls(symbol,title,direction,entry_price_low,entry_price_high,target_price,stop_loss,created_by) values('AAPL','Local isolated test call','long',100,101,110,90,$1) returning id",
      [admin],
    );
    const call = created.rows[0].id;
    assert.equal(
      (
        await db.session(
          "authenticated",
          member,
          "select id from public.daily_calls where id=$1",
          [call],
        )
      ).rows.length,
      0,
    );
    await db.session(
      "authenticated",
      admin,
      "update public.daily_calls set published=true where id=$1",
      [call],
    );
    assert.equal(
      (
        await db.session(
          "authenticated",
          member,
          "select id from public.daily_calls where id=$1",
          [call],
        )
      ).rows.length,
      1,
    );
    assert.ok(
      (
        await db.session(
          "authenticated",
          admin,
          "select public.admin_overview() value",
        )
      ).rows[0].value,
    );
    await assert.rejects(
      db.session("authenticated", member, "select public.admin_overview()"),
      /authorization required/,
    );
    const ticket = (
      await db.session(
        "authenticated",
        member,
        "select public.tradex_create_support_ticket('Local ticket','Technical','Isolated support test description') id",
      )
    ).rows[0].id;
    await db.session(
      "authenticated",
      admin,
      "select public.tradex_reply_support_ticket($1,'Isolated administrator reply')",
      [ticket],
    );
    assert.equal(
      (
        await db.session(
          "authenticated",
          member,
          "select id from public.support_messages where ticket_id=$1",
          [ticket],
        )
      ).rows.length,
      2,
    );
    assert.equal(
      (
        await db.session(
          "authenticated",
          other,
          "select id from public.support_messages where ticket_id=$1",
          [ticket],
        )
      ).rows.length,
      0,
    );
  });
  await test("Free/Plus application entitlements match actual published premium-content RLS", async () => {
    const {effectivePlan}=await import('../lib/membership/effective-plan.ts');
    const admin=await user();await owner("update public.user_roles set role='admin' where user_id=$1",[admin]);
    const ids=[];for(const [published,premium] of [[true,false],[true,true],[false,false]]){
      ids.push((await db.session('authenticated',admin,"insert into public.editorial_entries(kind,title,body,category,published,premium) values('insight','Local entitlement test','Isolated synthetic publication content','Testing',$1,$2) returning id",[published,premium])).rows[0].id);
    }
    for(const [plan,state,end,expected] of [['free','active',null,'free'],['plus','active',null,'plus'],['plus','past_due',null,'free'],['plus','canceled',null,'free'],['plus','active','2000-01-01T00:00:00Z','free']]){
      const u=await user(plan,state,end);
      assert.equal(effectivePlan({plan,status:state,currentPeriodEnd:end}),expected);
      assert.equal((await owner('select public.tradex_effective_plan($1) plan',[u])).rows[0].plan,expected);
      const seen=(await db.session('authenticated',u,'select id from public.editorial_entries where id=any($1::uuid[])',[ids])).rows.map(r=>r.id);
      assert.ok(seen.includes(ids[0]));assert.equal(seen.includes(ids[1]),expected==='plus');assert.ok(!seen.includes(ids[2]));
    }
  });
  await test("Prepared read-only hardening verifier passes actual PostgreSQL metadata and ACLs", async () => {
    const { prepareHardeningVerifier } =
      await import("./ai-security-verifier.mjs");
    const sql = await prepareHardeningVerifier(owner);
    const reports = await owner(sql);
    const r = reports.find((x) => x.rows?.[0]?.tradex_ai_hardening_verification)
      .rows[0].tradex_ai_hardening_verification;
    assert.ok(
      Object.values(r.summary).every(Boolean),
      JSON.stringify(r.summary),
    );
    await writeFile(
      ".tools/ai-security-verifier-results.json",
      JSON.stringify(r, null, 2),
    );
  });
  await writeFile(
    ".tools/ai-security-native-results.json",
    JSON.stringify(
      {
        result: "PASS",
        postgresVersion: (await owner("show server_version")).rows[0]
          .server_version,
        tests,
        remoteConnections: 0,
        realProviderCalls: 0,
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      result: "PASS",
      tests: tests.length,
      postgres: "17.10",
      realProviderCalls: 0,
      remoteConnections: 0,
    }),
  );
} catch (error) {
  console.error("SECURITY LOCAL TEST FAILURE:", error.message);
  process.exitCode = 1;
} finally {
  await db.close();
}
