import test from "node:test";
import assert from "node:assert/strict";
import { isolatedDemoDeployment } from "../lib/deployment-mode";
import { supabaseConfigured } from "../lib/supabase/config";
import { seedPreview } from "../lib/demo-preview/fixtures";
import { demoResearch } from "../lib/demo-preview/research";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
test("isolated hosting is opt-in and real Supabase is disabled even with configured public keys", () => {
  assert.equal(isolatedDemoDeployment({}), false);
  assert.equal(
    isolatedDemoDeployment({ TRADEX_DEMO_DEPLOYMENT: "true" }),
    false,
  );
  assert.equal(
    isolatedDemoDeployment({ TRADEX_DEMO_DEPLOYMENT: "isolated" }),
    true,
  );
  const before = process.env.TRADEX_DEMO_DEPLOYMENT;
  try {
    process.env.TRADEX_DEMO_DEPLOYMENT = "isolated";
    assert.equal(supabaseConfigured(), false);
  } finally {
    if (before === undefined) delete process.env.TRADEX_DEMO_DEPLOYMENT;
    else process.env.TRADEX_DEMO_DEPLOYMENT = before;
  }
  assert.match(
    readFileSync("lib/demo-preview/route.ts", "utf8"),
    /!isolatedDemoDeployment\(\)/,
  );
  assert.ok(readFileSync(".vercelignore", "utf8").includes(".env*"));
});
test("demo forecast reuses Tradex math honestly, without fabricated history, indicators or external AI values", () => {
  const mover = seedPreview().movers[0],
    result = demoResearch(mover);
  assert.equal(result.snapshot.observations, 7);
  assert.equal(result.snapshot.currentPrice, mover.price);
  assert.equal(result.snapshot.rsi14, null);
  assert.equal(result.snapshot.sma20, null);
  assert.equal(result.snapshot.atr14, null);
  assert.equal(result.results[0].status, "available");
  for (const r of result.results.slice(1)) {
    assert.equal(r.status, "not_connected");
    assert.equal("forecast" in r, false);
  }
  assert.deepEqual(demoResearch(mover), result);
});
test("isolated server adapters refuse provider calls and force notifications off despite dummy credentials", () => {
  const code = [
    'import assert from "node:assert/strict";',
    'let calls=0; globalThis.fetch=async()=>{calls++;throw Error("Network is prohibited in isolated demo");};',
    'const {twelveData}=await import("./lib/market-data/twelve-data.ts");',
    'const {openAIForecastProvider}=await import("./lib/forecasts/openai.ts");',
    'const {anthropicForecastProvider}=await import("./lib/forecasts/anthropic.ts");',
    'const {notificationPolicy}=await import("./lib/login-notifications/config.ts");',
    'assert.equal((await twelveData.quotes(["AAPL"])).AAPL.data,null);',
    'assert.equal((await twelveData.history("AAPL")).data,null);',
    "assert.equal(openAIForecastProvider.configured(),false);assert.equal(anthropicForecastProvider.configured(),false);",
    'assert.equal(notificationPolicy().mode,"off");assert.equal(calls,0);',
  ].join("\n");
  execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import=tsx",
      "--input-type=module",
      "-e",
      code,
    ],
    {
      encoding: "utf8",
      timeout: 15000,
      env: {
        ...process.env,
        NODE_ENV: "production",
        TRADEX_DEMO_DEPLOYMENT: "isolated",
        TWELVE_DATA_API_KEY: "unit-only",
        OPENAI_API_KEY: "unit-only",
        ANTHROPIC_API_KEY: "unit-only",
        LOGIN_NOTIFICATIONS_MODE: "live",
        LOGIN_NOTIFICATIONS_AUTHORIZED: "true",
        LOGIN_NOTIFICATIONS_STORAGE_ENABLED: "true",
      },
    },
  );
});
