import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  internalTesting,
  validInternalPreview,
  internalUserAllowed,
  internalProviderAllowed,
  INTERNAL_PROJECT_ID,
} from "../lib/internal-testing";
import { fetchMarketJson } from "../lib/market-data/transport";
import {
  createOpenAIForecastProvider,
  createAnthropicForecastProvider,
} from "../lib/forecasts/provider-core";
const uid = "11111111-1111-4111-8111-111111111111";
const env = {
  TRADEX_INTERNAL_TESTING: "true",
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_PROJECT_ID: INTERNAL_PROJECT_ID,
  NEXT_PUBLIC_SUPABASE_URL: "https://xukxyovhsfwpqpzlhsml.supabase.co",
  TRADEX_INTERNAL_TEST_USER_IDS: uid,
};
test("internal preview requires the exact project, Preview target, Dev database and explicit account", () => {
  assert.equal(validInternalPreview(env), true);
  assert.equal(internalUserAllowed(uid, env), true);
  for (const change of [
    { VERCEL_ENV: "production" },
    { VERCEL_PROJECT_ID: "other" },
    { NEXT_PUBLIC_SUPABASE_URL: "https://other.supabase.co" },
    { VERCEL: "" },
    { TRADEX_INTERNAL_TEST_USER_IDS: "" },
  ])
    assert.equal(internalUserAllowed(uid, { ...env, ...change }), false);
  assert.equal(
    internalUserAllowed("22222222-2222-4222-8222-222222222222", env),
    false,
  );
  assert.equal(internalTesting({}), false);
  assert.equal(internalUserAllowed(uid, {}), true);
  assert.equal(internalProviderAllowed(env), false);
  assert.equal(internalProviderAllowed({}), true);
});
test("internal provider restriction denies before any market/model transport dispatch", async () => {
  const previous = process.env.TRADEX_INTERNAL_TESTING;
  process.env.TRADEX_INTERNAL_TESTING = "true";
  let calls = 0;
  try {
    await assert.rejects(
      fetchMarketJson(
        "quote",
        { symbol: "AAPL" },
        "isolated-test-key",
        async () => {
          calls++;
          throw Error("must not run");
        },
      ),
      /Market prices are currently unavailable/,
    );
    for (const create of [
      createOpenAIForecastProvider,
      createAnthropicForecastProvider,
    ]) {
      const p = create({
        apiKey: "isolated-test-key",
        model: "isolated-model",
        fetchImpl: async () => {
          calls++;
          throw Error("must not run");
        },
      });
      assert.equal(p.configured(), false);
    }
    assert.equal(calls, 0);
  } finally {
    if (previous === undefined) delete process.env.TRADEX_INTERNAL_TESTING;
    else process.env.TRADEX_INTERNAL_TESTING = previous;
  }
});
test("account admission, signup and hosted research retain server gates", () => {
  assert.match(
    readFileSync("lib/auth.ts", "utf8"),
    /internalUserAllowed\(claims.sub\)/,
  );
  assert.match(
    readFileSync("app/actions/auth.ts", "utf8"),
    /if\s*\(internalTesting\(\)\)/,
  );
  const saved = readFileSync("lib/agent-preview/account-results.ts", "utf8");
  assert.match(saved, /validInternalPreview\(\)/);
  const run = readFileSync("lib/agent-preview/fixture-handler.ts", "utf8");
  assert.match(run, /!validInternalPreview\(\)/);
  const handler = readFileSync("lib/agent-preview/account-handler.ts", "utf8");
  assert.match(handler, /storage: "unavailable"|storage:"unavailable"/);
});
test("native Python worker is signed, private and retains the original local engine", () => {
  const runner = readFileSync("lib/python-lab/runner.ts", "utf8"),
    worker = readFileSync("api/python-backtest.py", "utf8"),
    gateway = readFileSync("lib/python-lab/hosted.ts", "utf8");
  assert.match(runner, /runHostedPython/);
  assert.match(runner, /python\/runner.py/);
  assert.match(worker, /hmac.compare_digest/);
  assert.match(worker, /from backtesting.engine import run_backtest/);
  assert.match(gateway, /createHmac/);
  assert.match(gateway, /AbortSignal.timeout\(15000\)/);
  assert.match(gateway, /redirect:"error"|redirect: "error"/);
});
