import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { effectivePlan } from "../lib/membership/effective-plan";
import {
  indexResearchAllowed,
  pythonResearchAllowed,
  localSavedSourcesAllowed,
} from "../lib/research-entitlements";

test("research tools keep index/ETF data behind effective paid membership while Free retains stock simulation", () => {
  assert.equal(indexResearchAllowed("free"), false);
  for (const symbol of ["SPY", "QQQ", "DIA"])
    assert.equal(pythonResearchAllowed("free", symbol), false);
  for (const symbol of ["AAPL", "TSLA", "NVDA", "JPM", "JNJ"])
    assert.equal(pythonResearchAllowed("free", symbol), true);
  for (const plan of ["plus", "pro", "elite"] as const) {
    assert.equal(indexResearchAllowed(plan), true);
    for (const symbol of ["SPY", "QQQ", "DIA", "AAPL"])
      assert.equal(pythonResearchAllowed(plan, symbol), true);
  }
});
test("expired, canceled and past-due research membership cannot unlock ETF data", () => {
  const now = Date.parse("2026-11-20T12:00:00Z");
  for (const row of [
    {
      plan: "plus" as const,
      status: "canceled" as const,
      currentPeriodEnd: null,
    },
    {
      plan: "pro" as const,
      status: "past_due" as const,
      currentPeriodEnd: null,
    },
    {
      plan: "elite" as const,
      status: "active" as const,
      currentPeriodEnd: "2026-11-19T00:00:00Z",
    },
  ]) {
    const plan = effectivePlan(row, now);
    assert.equal(indexResearchAllowed(plan), false);
    assert.equal(pythonResearchAllowed(plan, "SPY"), false);
    assert.equal(pythonResearchAllowed(plan, "AAPL"), true);
  }
});
test("saved local research cannot become a hosted snapshot-reading capability", () => {
  assert.equal(localSavedSourcesAllowed({ NODE_ENV: "development" }), true);
  for (const env of [
    { NODE_ENV: "production" },
    { NODE_ENV: "development", VERCEL: "1" },
    { NODE_ENV: "development", NETLIFY: "true" },
    { NODE_ENV: "test" },
  ])
    assert.equal(localSavedSourcesAllowed(env), false);
});
test("normal research handlers gate membership before compute and retain disconnected paid index review", () => {
  const index = readFileSync("app/api/index-forecast/route.ts", "utf8"),
    python = readFileSync("app/api/python-lab/route.ts", "utf8");
  for (const source of [index, python]) {
    assert.match(source, /await researchUser\(\)/);
    assert.match(source, /await getUserPlan\(\)/);
    assert.match(source, /privatePost\(request\)/);
  }
  assert.ok(
    index.indexOf("indexResearchAllowed(membership.plan)") <
      index.indexOf("await buildIndexForecast(input)"),
  );
  assert.ok(
    python.indexOf(
      "pythonResearchAllowed(membership.plan, input.config.symbol)",
    ) < python.indexOf("await executeBacktest(input"),
  );
  assert.ok(
    index.indexOf("if (input.review)") <
      index.indexOf("await buildIndexForecast(input)"),
  );
});
test("shared tools have authenticated wrappers without switching normal pages to preview APIs", () => {
  for (const [file, component] of [
    ["app/(workspace)/strategies/page.tsx", "PythonLab"],
    ["app/(workspace)/research/indices/page.tsx", "IndexLab"],
    ["app/(workspace)/strategies/algo/page.tsx", "AlgoTerminal"],
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /await requireUser\(\)/);
    assert.ok(source.includes(component));
    assert.match(source, /embedded/);
    assert.doesNotMatch(
      source,
      new RegExp("<" + component + "[^>]*\\bpreview\\b"),
    );
  }
  assert.match(
    readFileSync("components/algo-preview/terminal.tsx", "utf8"),
    /embedded \? "\/strategies" : "\/algo-preview\/python"/,
  );
});
