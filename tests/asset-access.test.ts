import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadAccessibleAsset } from "../lib/asset-access";
import { effectivePlan } from "../lib/membership/effective-plan";
import type { MarketAsset, MarketInstrument } from "../lib/market-data/types";
import type { PlanKey } from "../lib/membership/types";

const asset: MarketAsset = {
  symbol: "AAPL",
  quote: { data: null, stale: false, fetchedAt: null, error: "Test fixture" },
  history: { data: null, stale: false, fetchedAt: null, error: "Test fixture" },
};
const instrument = (type: MarketInstrument["type"]): MarketInstrument => ({
  symbol: type === "Forex" ? "EUR/USD" : "AAPL",
  name: "Isolated access fixture",
  exchange: "NASDAQ",
  currency: "USD",
  country: "United States",
  type,
});

test("Free arbitrary Market Lens symbols cannot fetch paid-category prices or history", async () => {
  for (const [type, requiredPlan] of [
    ["ETF", "Plus"],
    ["Index", "Plus"],
    ["Forex", "Pro"],
    ["Crypto", "Pro"],
    ["Commodity", "Pro"],
  ] as const) {
    const calls: string[] = [];
    const result = await loadAccessibleAsset(instrument(type).symbol, "free", {
      instrument: async () => {
        calls.push("metadata");
        return instrument(type);
      },
      asset: async () => {
        calls.push("prices-and-history");
        return asset;
      },
    });
    assert.equal(result.status, "restricted");
    if (result.status === "restricted")
      assert.equal(result.requiredPlan, requiredPlan);
    assert.deepEqual(calls, ["metadata"]);
  }
});

test("permitted research preserves each plan's existing market coverage", async () => {
  const cases: [PlanKey, MarketInstrument["type"], boolean][] = [
    ["free", "Equity", true],
    ["plus", "ETF", true],
    ["plus", "Index", true],
    ["plus", "Forex", false],
    ["pro", "Forex", true],
    ["pro", "Crypto", true],
    ["elite", "Commodity", true],
    ["elite", "Future", false],
  ];
  for (const [plan, type, allowed] of cases) {
    let paidDataCalls = 0;
    const result = await loadAccessibleAsset(instrument(type).symbol, plan, {
      instrument: async () => instrument(type),
      asset: async () => {
        paidDataCalls++;
        return asset;
      },
    });
    assert.equal(result.status === "available", allowed, `${plan} / ${type}`);
    assert.equal(paidDataCalls, allowed ? 1 : 0);
    if (result.status === "available") assert.equal(result.asset, asset);
  }
});

test("missing, unknown and failed discovery never fall back to paid-class prices", async () => {
  let paidDataCalls = 0;
  const load = async () => {
    paidDataCalls++;
    return asset;
  };
  for (const value of [null, instrument("Other")]) {
    const result = await loadAccessibleAsset("UNKNOWN", "elite", {
      instrument: async () => value,
      asset: load,
    });
    assert.equal(result.status, "unavailable");
  }
  await assert.rejects(
    loadAccessibleAsset("UNKNOWN", "elite", {
      instrument: async () => {
        throw Error("Discovery unavailable");
      },
      asset: load,
    }),
    /Discovery unavailable/,
  );
  assert.equal(paidDataCalls, 0);
});

test("asset loading waits until metadata authorization has completed", async () => {
  let resolve: (value: MarketInstrument) => void = () => {};
  const metadata = new Promise<MarketInstrument>((done) => (resolve = done));
  const calls: string[] = [];
  const pending = loadAccessibleAsset("AAPL:NASDAQ", "free", {
    instrument: async (symbol) => {
      assert.equal(symbol, "AAPL:NASDAQ");
      calls.push("metadata");
      return metadata;
    },
    asset: async (symbol) => {
      assert.equal(symbol, "AAPL:NASDAQ");
      calls.push("prices-and-history");
      return asset;
    },
  });
  await Promise.resolve();
  assert.deepEqual(calls, ["metadata"]);
  resolve(instrument("Equity"));
  assert.equal((await pending).status, "available");
  assert.deepEqual(calls, ["metadata", "prices-and-history"]);
});

test("expired or inactive paid memberships cannot retain paid Market Lens access", async () => {
  for (const [status, end] of [
    ["active", "2000-01-01T00:00:00Z"],
    ["past_due", null],
    ["canceled", null],
  ] as const) {
    const plan = effectivePlan({
      plan: "plus",
      status,
      currentPeriodEnd: end,
    });
    const result = await loadAccessibleAsset("AAPL", plan, {
      instrument: async () => instrument("ETF"),
      asset: async () => {
        assert.fail("Inactive plan must not load paid data");
      },
    });
    assert.equal(result.status, "restricted");
  }
});

test("Dashboard and Research both use the gate before direct asset data access", () => {
  for (const file of [
    "app/(workspace)/dashboard/page.tsx",
    "app/(workspace)/research/[ticker]/page.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /loadAccessibleAsset\([^,]+, membership\.plan,/);
    assert.doesNotMatch(source, /\bgetAsset\(/);
  }
  const dashboard = readFileSync("app/(workspace)/dashboard/page.tsx", "utf8");
  assert.match(dashboard, /access\.status === "available" \? \[selected\] : \[\]/);
});
