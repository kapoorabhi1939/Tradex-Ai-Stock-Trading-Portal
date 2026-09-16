import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ForecastComparison } from "../components/forecast-comparison";
import { createTradexForecast } from "../lib/forecasts/tradex";
import type { ForecastResult } from "../lib/forecasts/types";
import type { TechnicalSnapshot } from "../lib/technical-analysis";

const snapshot: TechnicalSnapshot = {
  symbol: "AAPL",
  companyName: "Apple Inc.",
  currency: "USD",
  exchange: "NASDAQ",
  marketOpen: false,
  marketDataTimestamp: "2026-09-16T20:00:00.000Z",
  currentPrice: 228.64,
  previousClose: 226,
  dailyChange: 2.64,
  dailyPercentChange: 1.17,
  open: 226.2,
  high: 229.4,
  low: 225.8,
  volume: 50_000_000,
  averageVolume: 47_000_000,
  relativeVolume: 1.06,
  momentum5: 2.2,
  momentum20: 5.1,
  sma20: 221,
  sma50: 214,
  sma60: 211,
  priceVsSma20: 3.46,
  sma20VsSma60: 4.74,
  rsi14: 61,
  atr14: 4.2,
  historicalVolatility: 28,
  high20: 230,
  low20: 207,
  high52Week: 240,
  low52Week: 164,
  classicPivot: 227,
  r1: 230,
  r2: 232,
  s1: 224,
  s2: 221,
  support: 224,
  resistance: 230,
  trend: "bullish",
  observations: 260,
};

test("keyless comparison renders Tradex only and no fabricated external data", () => {
  const results: ForecastResult[] = [
    {
      provider: "tradex",
      status: "available",
      forecast: createTradexForecast(snapshot),
    },
    {
      provider: "openai",
      status: "not_connected",
      message:
        "Connect the OpenAI API to enable independent AI market research and forecasting.",
    },
    {
      provider: "anthropic",
      status: "not_connected",
      message:
        "Connect the Anthropic API to enable independent AI market research and forecasting.",
    },
  ];
  const markup = renderToStaticMarkup(
    createElement(ForecastComparison, {
      snapshot,
      results,
      usage: { used: 0, allowance: 2, period: "2026-09" },
    }),
  );
  assert.match(markup, /Tradex Forecast/);
  assert.match(markup, /ChatGPT Forecast/);
  assert.match(markup, /Claude Forecast/);
  assert.equal((markup.match(/Not connected/g) ?? []).length, 2);
  assert.match(markup, /Tradex only/);
  assert.match(markup, /Available models: Tradex/);
  assert.match(markup, /7-day target/);
  assert.match(markup, /30-day target/);
  assert.match(markup, /informational estimates and are not investment advice/);
  assert.doesNotMatch(markup, /Research sources/);
  assert.doesNotMatch(markup, /2 OF 3|3 OF 3/);
});

test("research route fetches one asset and calculates one shared snapshot", () => {
  const source = readFileSync(
    new URL("../app/(workspace)/research/[ticker]/page.tsx", import.meta.url),
    "utf8",
  );
  assert.equal((source.match(/getAsset\(symbol\)/g) ?? []).length, 1);
  assert.match(source, /getInstrument\(symbol\)/);
  assert.match(
    source,
    /if \(!canAccessAssetClass\(membership\.plan, assetClass\)\)/,
  );
  assert.ok(
    source.indexOf("if (!canAccessAssetClass") <
      source.indexOf("const asset = await getAsset(symbol)"),
  );
  assert.equal((source.match(/buildTechnicalSnapshot\(/g) ?? []).length, 1);
  assert.doesNotMatch(
    source,
    /openAIForecastProvider|anthropicForecastProvider/,
  );
  assert.match(source, /getUserForecastExperience\(snapshot\)/);
});
