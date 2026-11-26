import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { effectivePlan } from "../lib/membership/effective-plan";
import {
  localUnlimitedRequested,
  trustedForecastOrigin,
} from "../lib/forecasts/security-config";
import {
  secureExternalForecast,
  type ForecastSecurityStore,
} from "../lib/forecasts/secure-generation";
import type { TechnicalSnapshot } from "../lib/technical-analysis";
import type {
  Forecast,
  ForecastProvider,
  ForecastResult,
} from "../lib/forecasts/types";
const snapshot = {
  symbol: "AAPL",
  currentPrice: 100,
  marketDataTimestamp: new Date().toISOString(),
} as TechnicalSnapshot;
const forecast: Forecast = {
  provider: "openai",
  model: "actual-provider-model",
  direction: "neutral",
  confidence: 50,
  currentPrice: 100,
  sevenDay: { target: 100, low: 90, high: 110 },
  thirtyDay: { target: 100, low: 80, high: 120 },
  summary: "Isolated mock result for tests only.",
  bullFactors: ["Test"],
  bearFactors: ["Test"],
  reasons: ["Test"],
  risks: ["Test"],
  sources: [],
  generatedAt: new Date().toISOString(),
  marketDataTimestamp: snapshot.marketDataTimestamp,
  researchPerformed: false,
};
function setup() {
  const events: string[] = [];
  let identity = "";
  const store: ForecastSecurityStore = {
    reserve: async (r) => {
      events.push("reserve");
      identity = r.requestId;
      return { status: "reserved", reservationId: r.requestId };
    },
    start: async () => {
      events.push("start");
      return true;
    },
    complete: async () => {
      events.push("complete");
      return true;
    },
    fail: async (_r, d) => {
      events.push("fail:" + d);
    },
    usage: async () => ({
      used: 0,
      reserved: 0,
      allowance: 2,
      period: "2026-10",
    }),
  };
  const provider: ForecastProvider = {
    id: "openai",
    label: "No-cost mock",
    model: "configured-model",
    configured: () => true,
    forecast: async () => {
      events.push("provider");
      return {
        provider: "openai",
        status: "available",
        forecast,
        providerReceipt: "fixture_receipt",
      };
    },
  };
  return {
    events,
    store,
    provider,
    get id() {
      return identity;
    },
  };
}
test("effective access uses active/unexpired plan, retaining exact expiry boundary", () => {
  const base = {
    plan: "plus",
    status: "active",
    currentPeriodEnd: null,
  } as const;
  assert.equal(effectivePlan(base, 1000), "plus");
  for (const row of [
    { ...base, status: "past_due" as const },
    { ...base, status: "canceled" as const },
    { ...base, currentPeriodEnd: new Date(1000).toISOString() },
    { ...base, currentPeriodEnd: "invalid" },
  ])
    assert.equal(effectivePlan(row, 1000), "free");
  assert.equal(
    effectivePlan(
      { ...base, currentPeriodEnd: new Date(1001).toISOString() },
      1000,
    ),
    "plus",
  );
});
test("local unlimited cannot activate in Production/hosted/spoofed configurations", () => {
  const ref = "xukxyovhsfwpqpzlhsml";
  const env = {
    NODE_ENV: "development",
    TRADEX_LOCAL_UNLIMITED_AI: "true",
    TRADEX_DEV_SUPABASE_PROJECT_REF: ref,
    NEXT_PUBLIC_SUPABASE_URL: "https://" + ref + ".supabase.co",
  };
  assert.equal(localUnlimitedRequested(env), true);
  for (const change of [
    { NODE_ENV: "production" },
    { VERCEL: "1" },
    { NETLIFY: "true" },
    { TRADEX_DEV_SUPABASE_PROJECT_REF: "" },
    { NEXT_PUBLIC_SUPABASE_URL: "http://" + ref + ".supabase.co" },
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://" + ref + ".supabase.co.attacker.test",
    },
  ])
    assert.equal(localUnlimitedRequested({ ...env, ...change }), false);
});
test("service origin guard rejects plaintext, credentials and arbitrary hosts", () => {
  assert.equal(
    trustedForecastOrigin("https://xukxyovhsfwpqpzlhsml.supabase.co"),
    true,
  );
  for (const s of [
    "http://xukxyovhsfwpqpzlhsml.supabase.co",
    "https://user:password@xukxyovhsfwpqpzlhsml.supabase.co",
    "https://attacker.test",
    "https://xukxyovhsfwpqpzlhsml.supabase.co/other",
    "https://xukxyovhsfwpqpzlhsml.supabase.co?query=x",
  ])
    assert.equal(trustedForecastOrigin(s), false);
});
test("paid dispatch is strictly reserve -> start -> provider -> trusted complete; receipt stays server-side", async () => {
  const s = setup();
  const r = await secureExternalForecast({
    userId: randomUUID(),
    ...s,
    snapshot,
  });
  assert.equal(r.status, "available");
  assert.deepEqual(s.events, ["reserve", "start", "provider", "complete"]);
  assert.equal("providerReceipt" in r, false);
});
test("missing security backend or quota exhaustion fails closed before any provider call", async () => {
  const s = setup();
  assert.equal(
    (
      await secureExternalForecast({
        userId: randomUUID(),
        provider: s.provider,
        snapshot,
        store: null,
      })
    ).status,
    "unavailable",
  );
  s.store.reserve = async () => ({ status: "quota_exhausted" });
  assert.equal(
    (await secureExternalForecast({ userId: randomUUID(), ...s, snapshot }))
      .status,
    "unavailable",
  );
  assert.deepEqual(s.events, []);
});
test("trusted cache hit reuses result without start, paid dispatch or consumption", async () => {
  const s = setup();
  s.store.reserve = async () => ({ status: "cached", forecast });
  const r = await secureExternalForecast({
    userId: randomUUID(),
    ...s,
    snapshot,
  });
  assert.equal(r.status, "available");
  assert.ok(r.status === "available" && r.cached);
  assert.deepEqual(s.events, []);
});
test("RPC unavailability and lost start acknowledgement do not dispatch paid calls", async () => {
  const s = setup();
  s.store.reserve = async () => {
    throw Error("offline");
  };
  assert.equal(
    (await secureExternalForecast({ userId: randomUUID(), ...s, snapshot }))
      .status,
    "unavailable",
  );
  assert.deepEqual(s.events, []);
  const t = setup();
  t.store.start = async () => {
    throw Error("lost acknowledgement");
  };
  await secureExternalForecast({ userId: randomUUID(), ...t, snapshot });
  assert.deepEqual(t.events, ["reserve", "fail:confirmed"]);
});
test("duplicate/busy start does not refund another live dispatch", async () => {
  const s = setup();
  s.store.start = async () => false;
  await secureExternalForecast({ userId: randomUUID(), ...s, snapshot });
  assert.deepEqual(s.events, ["reserve"]);
});
test("confirmed failure refunds; thrown or ambiguous provider failure consumes by documented policy", async () => {
  const s = setup();
  s.provider.forecast = async () => ({
    provider: "openai",
    status: "unavailable",
    message: "Definite rejection",
    failureDisposition: "confirmed",
  });
  await secureExternalForecast({ userId: randomUUID(), ...s, snapshot });
  assert.deepEqual(s.events, ["reserve", "start", "fail:confirmed"]);
  const t = setup();
  t.provider.forecast = async () => {
    throw Error("unknown provider outcome");
  };
  await secureExternalForecast({ userId: randomUUID(), ...t, snapshot });
  assert.deepEqual(t.events, ["reserve", "start", "fail:ambiguous"]);
});
test("missing receipt or mismatched provider/snapshot cannot become a trusted cache result", async () => {
  for (const result of [
    { provider: "openai", status: "available", forecast },
    {
      provider: "anthropic",
      status: "available",
      forecast,
      providerReceipt: "fixture_receipt",
    },
    {
      provider: "openai",
      status: "available",
      forecast: { ...forecast, marketDataTimestamp: "2000-01-01T00:00:00Z" },
      providerReceipt: "fixture_receipt",
    },
  ] as ForecastResult[]) {
    const s = setup();
    s.provider.forecast = async () => result;
    assert.equal(
      (await secureExternalForecast({ userId: randomUUID(), ...s, snapshot }))
        .status,
      "unavailable",
    );
    assert.ok(s.events.includes("fail:ambiguous"));
    assert.ok(!s.events.includes("complete"));
  }
});
test("completion failure cannot display an unpersisted result", async () => {
  const s = setup();
  s.store.complete = async () => false;
  assert.equal(
    (await secureExternalForecast({ userId: randomUUID(), ...s, snapshot }))
      .status,
    "unavailable",
  );
  assert.deepEqual(s.events, [
    "reserve",
    "start",
    "provider",
    "fail:ambiguous",
  ]);
});
