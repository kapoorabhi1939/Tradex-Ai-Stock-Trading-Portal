import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { hostedResearchConfigured, hostedResearchUserAllowed, hostedResearchRequestAllowed, hostedResearchLiveConfigured, hostedMarketExecutionAllowed } from "../lib/hosted-research-policy";
import { liveStatus } from "../lib/agent-preview/live-policy";
import { accountResearchScope } from "../lib/agent-preview/account-scope";
import { listResearchHistory, saveResearchHistory, readResearchHistory } from "../lib/research-storage";
import { acquireResearchCompute } from "../lib/research-compute";
import { reserveResearchMarketCredit } from "../lib/research-market-budget";
import { researchQuota } from "../lib/hosted-research-quota";
import { syntheticIndexForecast } from "../lib/index-forecast/synthetic";

const uid = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222";
const env = { NODE_ENV: "production", TRADEX_RESEARCH_RUNTIME: "self-hosted", TRADEX_RESEARCH_ENABLED: "true",
  TRADEX_RESEARCH_ORIGIN: "https://tradex.example", NEXT_PUBLIC_SUPABASE_URL: "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
  TRADEX_RESEARCH_DATA_DIR: "/app/.cache/tradex-agent-lab", TRADEX_RESEARCH_TEST_USER_IDS: uid };
const request = (origin = env.TRADEX_RESEARCH_ORIGIN, host = "tradex.example", forwarded = host) => new Request(origin + "/api/research/agents/run", {
  headers: { origin, host, "x-forwarded-host": forwarded }, method: "POST" });
function temporary(fn: (root: string) => void) { const root = mkdtempSync(path.join(tmpdir(), "tradex-hosted-test-")); try { fn(root); } finally { rmSync(root, { recursive: true }); } }

test("hosted mode requires production Docker configuration and explicit UUID/admin admission", () => {
  assert.equal(hostedResearchConfigured(env), true);
  assert.equal(hostedResearchUserAllowed(uid, false, env), true);
  assert.equal(hostedResearchUserAllowed(other, false, env), false);
  assert.equal(hostedResearchUserAllowed(other, true, env), true);
  for (const change of [{ NODE_ENV: "development" }, { VERCEL: "1" }, { NETLIFY: "true" }, { TRADEX_DEMO_DEPLOYMENT: "isolated" }, { TRADEX_INTERNAL_TESTING: "true" },
    { TRADEX_RESEARCH_ENABLED: "false" }, { TRADEX_RESEARCH_ORIGIN: "http://tradex.example" }, { TRADEX_RESEARCH_DATA_DIR: "relative" }, { NEXT_PUBLIC_SUPABASE_URL: "https://evil.test" }])
    assert.equal(hostedResearchUserAllowed(uid, true, { ...env, ...change }), false);
  assert.equal(hostedResearchUserAllowed(uid, true, { ...env, TRADEX_RESEARCH_TEST_USER_IDS: "malformed" }), false);
});
test("hosted origin is pinned independently of untrusted Host and forwarding headers", () => {
  assert.equal(hostedResearchRequestAllowed(request(), env), true);
  for (const r of [request("https://evil.example"), request(env.TRADEX_RESEARCH_ORIGIN, "evil.example"), request(env.TRADEX_RESEARCH_ORIGIN, "tradex.example", "evil.example")])
    assert.equal(hostedResearchRequestAllowed(r, env), false);
});
test("keys and simulations cannot implicitly enable metered providers or market display", () => {
  const keys = { ...env, OPENAI_API_KEY: "test-only", TWELVE_DATA_API_KEY: "test-only", SUPABASE_SERVICE_ROLE_KEY: "test-only" };
  assert.equal(hostedResearchLiveConfigured(keys), false); assert.equal(hostedMarketExecutionAllowed(keys), false);
  const approved = { ...keys, TRADEX_RESEARCH_PAID_APPROVED: "true", TRADEX_RESEARCH_MARKET_REQUESTS_APPROVED: "true", TRADEX_MARKET_DISPLAY_APPROVED: "true", TRADEX_RESEARCH_QUOTA_SCHEMA: "v1",
    TRADEX_AGENT_ACCESS_TOKEN: "x".repeat(32), TRADEX_AGENT_SEC_USER_AGENT: "TradeX test contact@example.test", TRADEX_AGENT_EXTERNAL_AUTHORIZED: "true", TRADEX_AGENT_OPENAI: "true", TRADEX_AGENT_TWELVE_DATA: "true" };
  assert.equal(liveStatus(approved).enabled, true);
  for (const change of [{ TRADEX_RESEARCH_PAID_APPROVED: "false" }, { TRADEX_RESEARCH_MARKET_REQUESTS_APPROVED: "false" }, { TRADEX_MARKET_DISPLAY_APPROVED: "false" }, { TRADEX_RESEARCH_QUOTA_SCHEMA: "" }, { SUPABASE_SERVICE_ROLE_KEY: "" }])
    assert.equal(liveStatus({ ...approved, ...change }).enabled, false);
});
test("private history survives re-opening, isolates users/projects and bounds retention", () => temporary(root => {
  const scope = accountResearchScope(env.NEXT_PUBLIC_SUPABASE_URL, uid), foreign = accountResearchScope(env.NEXT_PUBLIC_SUPABASE_URL, other);
  const id = saveResearchHistory(scope, "fixture", "Simulated research", true, { test: 1 }, root);
  assert.deepEqual(readResearchHistory(scope, "fixture", id, root).result, { test: 1 });
  assert.equal(listResearchHistory(foreign, root).length, 0);
  assert.throws(() => readResearchHistory(foreign, "fixture", id, root));
  assert.throws(() => readResearchHistory(scope, "fixture", "../" + id, root));
  assert.throws(() => listResearchHistory("../escape", root));
  const project = accountResearchScope("https://bbbbbbbbbbbbbbbbbbbb.supabase.co", uid);
  assert.equal(listResearchHistory(project, root).length, 0);
  for (let i = 0; i < 22; i++) saveResearchHistory(scope, "python", "Run " + i, true, { i }, root);
  assert.equal(listResearchHistory(scope, root).filter(x => x.tool === "python").length, 20);
  assert.equal(listResearchHistory(scope, root).filter(x => x.tool === "fixture").length, 1);
  assert.throws(() => saveResearchHistory(scope, "python", "oversize", true, "x".repeat(2_000_000), root));
}));
test("shared compute lease rejects a burst and survives module/server re-entry until explicitly released", () => temporary(root => {
  const first = acquireResearchCompute(root); assert.ok(first);
  for (let i = 0; i < 30; i++) assert.equal(acquireResearchCompute(root), null);
  first(); const next = acquireResearchCompute(root); assert.ok(next); next();
}));
test("research market budgets remain closed across new instances and clock minute changes", () => temporary(root => {
  const limits = { TRADEX_AGENT_MARKET_CREDITS_PER_MINUTE: "1", TRADEX_AGENT_MARKET_CREDITS_PER_DAY: "2" };
  const now = new Date("2026-12-09T10:00:00Z"); reserveResearchMarketCredit(root, limits, now);
  assert.throws(() => reserveResearchMarketCredit(root, limits, now), /credit limit/);
  // Rejected minute slots conservatively retain their daily reservation.
  assert.throws(() => reserveResearchMarketCredit(root, limits, new Date(now.getTime() + 60_000)), /credit limit/);
}));
test("synthetic index calculations exercise all benchmarks without a provider transport", () => {
  for (const index of ["SPX", "NDX", "DJI"] as const) {
    const result = syntheticIndexForecast({ index, mode: "proxy", source: "fixture", review: false });
    assert.equal(result.status, "available"); assert.equal(result.source, "fixture"); assert.equal(result.traces.length, 0);
    assert.match(result.limitations[0], /SYNTHETIC SIMULATION/); assert.match(result.instrument!.name, /SIMULATED/);
    assert.ok(result.estimate!.lower <= result.estimate!.close);
  }
});
test("quota admission single-flights duplicate dispatches and never dispatches after denied/unavailable admission", async () => {
  const calls: string[] = [];
  const q = researchQuota(async name => { calls.push(name); return name === "tradex_ai_reserve" ? { status: "reserved" } : true; }, uid, other, "test-model", "AAPL", new Date().toISOString());
  await Promise.all(Array.from({ length: 25 }, () => q.beforeDispatch()));
  assert.deepEqual(calls, ["tradex_ai_reserve", "tradex_research_start"]);
  await q.complete({ simulatedProviderTest: true }); await q.fail();
  await assert.rejects(q.beforeDispatch(), /already finished/);
  assert.deepEqual(calls, ["tradex_ai_reserve", "tradex_research_start", "tradex_research_complete"]);
  for (const status of ["quota_exhausted", "busy", "expired", "configuration_error"])
    await assert.rejects(researchQuota(async () => ({ status }), uid, other, "test-model", "AAPL", "2026-12-09T00:00:00Z").beforeDispatch(), /Research/);
  await assert.rejects(researchQuota(async () => { throw Error("Unavailable fixture"); }, uid, other, "test-model", "AAPL", "2026-12-09T00:00:00Z").beforeDispatch());
});
test("Docker research retains private volume, Python bounds and service-only quota completion", () => {
  const compose = readFileSync("compose.yaml", "utf8"), runner = readFileSync("python/runner.py", "utf8");
  assert.match(compose, /mem_limit: 2g/); assert.match(compose, /cpus: 1.0/); assert.match(compose, /pids_limit: 128/);
  assert.match(compose, /research-data:\/app\/.cache\/tradex-agent-lab/);
  assert.match(runner, /RLIMIT_CPU/); assert.match(runner, /768 \* 1024/);
  const migration = readFileSync("supabase/migrations/202612090001_hosted_research_quota.sql", "utf8");
  assert.match(migration, /pg_advisory_xact_lock/); assert.match(migration, /from public,anon,authenticated,service_role/);
  assert.doesNotMatch(migration, /insert into public.ai_forecasts|alter table public.memberships/);
});
