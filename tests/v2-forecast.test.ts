import test from "node:test";
import assert from "node:assert/strict";
import type { MarketCandle, MarketQuote } from "../lib/market-data/types";
import {
  atr,
  buildTechnicalSnapshot,
  classifyTrend,
  historicalVolatility,
  momentum,
  pivotPoints,
  relativeVolume,
  rsi,
  sma,
} from "../lib/technical-analysis";
import { createTradexForecast } from "../lib/forecasts/tradex";
import {
  compareForecasts,
  createTradexTakeaway,
} from "../lib/forecasts/consensus";
import { normalizeExternalForecast } from "../lib/forecasts/schema";
import {
  createAnthropicForecastProvider,
  createOpenAIForecastProvider,
} from "../lib/forecasts/provider-core";
import type { Forecast } from "../lib/forecasts/types";
import { buildOpenAIForecastInput } from "../lib/forecasts/prompt";

const bars: MarketCandle[] = Array.from({ length: 260 }, (_, index) => {
  const close = 100 + index * 0.25;
  return {
    date: new Date(Date.UTC(2025, 0, index + 1)).toISOString().slice(0, 10),
    open: close - 0.5,
    high: close + 1,
    low: close - 1,
    close,
    volume: 1000 + index * 10,
  };
});
const quote: MarketQuote = {
  symbol: "AAPL",
  name: "Apple Inc.",
  exchange: "NASDAQ",
  currency: "USD",
  country: "United States",
  type: "Equity",
  price: bars.at(-1)!.close,
  previousClose: bars.at(-2)!.close,
  change: bars.at(-1)!.close - bars.at(-2)!.close,
  percentChange: (bars.at(-1)!.close / bars.at(-2)!.close - 1) * 100,
  open: bars.at(-1)!.open,
  high: bars.at(-1)!.high,
  low: bars.at(-1)!.low,
  volume: bars.at(-1)!.volume,
  timestamp: "2026-09-16T20:00:00.000Z",
  marketOpen: false,
};
const snapshot = buildTechnicalSnapshot(quote, bars);

function externalPayload(overrides: Record<string, unknown> = {}) {
  return {
    direction: "bullish",
    confidence: 72,
    sevenDay: { target: 166, low: 160, high: 170 },
    thirtyDay: { target: 172, low: 155, high: 180 },
    summary: "Momentum and trend support a cautious bullish outlook.",
    bullFactors: ["Technical momentum is positive."],
    bearFactors: ["Price could stall near resistance."],
    risks: ["Upcoming events can change the outlook."],
    sources: [
      {
        title: "Apple investor update",
        url: "https://www.apple.com/newsroom/",
        publisher: "Apple",
        publishedAt: "2026-09-15",
      },
    ],
    researchPerformed: true,
    ...overrides,
  };
}
function normalized(
  provider: "openai" | "anthropic",
  direction: Forecast["direction"],
): Forecast {
  const payload = externalPayload(
    provider === "openai"
      ? { direction, sources: [], researchPerformed: false }
      : { direction },
  );
  return normalizeExternalForecast(payload, {
    provider,
    model: provider + "-test",
    snapshot,
    generatedAt: "2026-09-16T20:01:00.000Z",
    researchPerformed: provider === "anthropic",
  });
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

test("technical formulas calculate SMA, momentum, RSI, ATR, volatility and volume", () => {
  assert.equal(sma([1, 2, 3, 4], 2), 3.5);
  assert.equal(sma([1, 2], 3), null);
  assert.ok(Math.abs(momentum([100, 110, 121], 2)! - 21) < 1e-10);
  assert.equal(rsi(Array.from({ length: 15 }, (_, index) => 100 + index)), 100);
  assert.equal(rsi(Array(15).fill(100)), 50);
  assert.equal(rsi(Array.from({ length: 15 }, (_, index) => 100 - index)), 0);
  const atrBars = Array.from({ length: 15 }, (_, index) => ({
    date: String(index),
    open: 100,
    high: 101,
    low: 99,
    close: 100,
    volume: 100,
  }));
  assert.equal(atr(atrBars), 2);
  assert.equal(historicalVolatility(Array(21).fill(100)), 0);
  assert.deepEqual(relativeVolume([...Array(20).fill(100), 200]), {
    average: 100,
    relative: 2,
  });
});

test("pivot, support, resistance and trend calculations are deterministic", () => {
  assert.deepEqual(
    pivotPoints({
      date: "2026-09-16",
      open: 100,
      high: 110,
      low: 90,
      close: 100,
      volume: 1,
    }),
    { pivot: 100, r1: 110, r2: 120, s1: 90, s2: 80 },
  );
  assert.equal(
    classifyTrend({ current: 120, sma20: 115, sma50: 110, momentum20: 4 }),
    "bullish",
  );
  assert.equal(
    classifyTrend({ current: 90, sma20: 95, sma50: 100, momentum20: -4 }),
    "bearish",
  );
  assert.equal(
    classifyTrend({ current: 100, sma20: null, sma50: 100, momentum20: 0 }),
    "neutral",
  );
  assert.equal(snapshot.observations, 260);
  assert.equal(snapshot.trend, "bullish");
  assert.ok(
    snapshot.support !== null && snapshot.support < snapshot.currentPrice,
  );
  assert.ok(
    snapshot.resistance !== null && snapshot.resistance > snapshot.currentPrice,
  );
  assert.ok(snapshot.high52Week !== null);
  assert.ok(snapshot.low52Week !== null);
});

test("technical engine handles insufficient history, missing volume and invalid prices", () => {
  assert.equal(sma([1, 2], 20), null);
  assert.equal(atr(bars.slice(0, 10)), null);
  assert.deepEqual(relativeVolume(Array(21).fill(null)), {
    average: null,
    relative: null,
  });
  const short = buildTechnicalSnapshot(quote, bars.slice(0, 10));
  assert.equal(short.rsi14, null);
  assert.equal(short.sma20, null);
  assert.equal(short.high52Week, null);
  assert.throws(() => buildTechnicalSnapshot({ ...quote, price: 0 }, bars));
});

test("Tradex Forecast is deterministic, bounded and produces ordered ranges", () => {
  const first = createTradexForecast(snapshot);
  const second = createTradexForecast(structuredClone(snapshot));
  assert.deepEqual(first, second);
  assert.equal(first.provider, "tradex");
  assert.ok(first.score! >= 0 && first.score! <= 100);
  assert.ok(first.confidence >= 0 && first.confidence <= 100);
  for (const range of [first.sevenDay, first.thirtyDay]) {
    assert.ok(range.low > 0);
    assert.ok(range.low <= range.target);
    assert.ok(range.target <= range.high);
  }
  assert.equal(first.researchPerformed, false);
  assert.deepEqual(first.sources, []);
});

test("higher volatility widens forecast ranges and moderates confidence", () => {
  const low = createTradexForecast({ ...snapshot, historicalVolatility: 10 });
  const high = createTradexForecast({ ...snapshot, historicalVolatility: 90 });
  assert.ok(
    high.sevenDay.high - high.sevenDay.low >
      low.sevenDay.high - low.sevenDay.low,
  );
  assert.ok(high.confidence < low.confidence);
});

test("consensus labels all required model combinations without unavailable agreement", () => {
  const tradex = createTradexForecast(snapshot);
  const alignedOpenAI: Forecast = {
    ...tradex,
    provider: "openai",
    model: "gpt-test",
    score: undefined,
  };
  assert.equal(compareForecasts([tradex]).label, "Tradex only");
  assert.equal(
    compareForecasts([
      tradex,
      alignedOpenAI,
      { ...alignedOpenAI, provider: "anthropic", model: "claude-test" },
    ]).label,
    "STRONG AGREEMENT",
  );
  assert.equal(
    compareForecasts([
      tradex,
      alignedOpenAI,
      { ...alignedOpenAI, provider: "anthropic", direction: "neutral" },
    ]).label,
    "MIXED OUTLOOK",
  );
  assert.equal(
    compareForecasts([
      { ...tradex, direction: "bullish" },
      normalized("openai", "neutral"),
      normalized("anthropic", "bearish"),
    ]).label,
    "DIVERGENT OUTLOOK",
  );
  assert.equal(
    compareForecasts([
      { ...tradex, direction: "bearish" },
      { ...alignedOpenAI, direction: "bearish" },
      {
        ...alignedOpenAI,
        provider: "anthropic",
        model: "claude-test",
        direction: "bearish",
      },
    ]).label,
    "STRONG AGREEMENT",
  );
  assert.equal(
    compareForecasts([
      tradex,
      {
        ...alignedOpenAI,
        sevenDay: {
          low: tradex.sevenDay.low * 1.3,
          target: tradex.sevenDay.target * 1.3,
          high: tradex.sevenDay.high * 1.3,
        },
        thirtyDay: {
          low: tradex.thirtyDay.low * 1.3,
          target: tradex.thirtyDay.target * 1.3,
          high: tradex.thirtyDay.high * 1.3,
        },
      },
    ]).label,
    "MIXED OUTLOOK",
  );
  assert.match(
    createTradexTakeaway([tradex], snapshot).summary,
    /Only the Tradex/,
  );
});

test("OpenAI prompt contains only the supplied market snapshot and no model conclusion", () => {
  const input = buildOpenAIForecastInput(snapshot);
  assert.match(input, /Market snapshot/);
  assert.match(input, /"symbol":"AAPL"/);
  assert.doesNotMatch(input, /Tradex (direction|confidence|target)/i);
});

test("OpenAI and Anthropic mocks normalize valid structured responses without fabricated sources", async () => {
  const payload = externalPayload();
  const openAIPayload = {
    direction: payload.direction,
    confidence: payload.confidence,
    sevenDay: payload.sevenDay,
    thirtyDay: payload.thirtyDay,
    summary: payload.summary,
    bullFactors: payload.bullFactors,
    bearFactors: payload.bearFactors,
    risks: payload.risks,
  };
  const openAI = createOpenAIForecastProvider({
    apiKey: "test-key",
    model: "gpt-test",
    now: () => new Date("2026-09-16T20:01:00.000Z"),
    fetchImpl: (async (_url, init) => {
      const request = JSON.parse(String(init?.body));
      assert.equal(request.model, "gpt-test");
      assert.equal(request.store, false);
      assert.equal(request.tools, undefined);
      assert.match(request.input, /Market snapshot/);
      assert.equal(request.text.format.type, "json_schema");
      assert.equal(request.text.format.strict, true);
      return jsonResponse({
        id: "resp_test",
        object: "response",
        created_at: 1,
        status: "completed",
        model: "gpt-test",
        output: [
          {
            id: "msg_test",
            type: "message",
            status: "completed",
            role: "assistant",
            content: [
              {
                type: "output_text",
                text: JSON.stringify(openAIPayload),
                annotations: [],
                logprobs: [],
              },
            ],
          },
        ],
        error: null,
        incomplete_details: null,
      });
    }) as typeof fetch,
  });
  const anthropic = createAnthropicForecastProvider({
    apiKey: "test-key",
    model: "claude-test",
    now: () => new Date("2026-09-16T20:01:00.000Z"),
    fetchImpl: (async (_url, init) => {
      const request = JSON.parse(String(init?.body));
      assert.equal(request.tools[0].type, "web_search_20260318");
      assert.match(request.messages[0].content, /Technical snapshot/);
      return jsonResponse({
        model: "claude-test",
        stop_reason: "end_turn",
        content: [{ type: "text", text: JSON.stringify(payload) }],
      });
    }) as typeof fetch,
  });
  const [openAIResult, anthropicResult] = await Promise.all([
    openAI.forecast(snapshot),
    anthropic.forecast(snapshot),
  ]);
  assert.equal(openAIResult.status, "available");
  assert.equal(anthropicResult.status, "available");
  if (openAIResult.status === "available") {
    assert.equal(openAIResult.forecast.provider, "openai");
    assert.equal(openAIResult.forecast.sources.length, 0);
    assert.equal(openAIResult.forecast.researchPerformed, false);
  }
  if (anthropicResult.status === "available") {
    assert.equal(anthropicResult.forecast.provider, "anthropic");
    assert.equal(anthropicResult.forecast.sources.length, 1);
  }
});

test("keyless, invalid, rate-limited, unavailable and timeout provider states are explicit", async () => {
  const keyless = createOpenAIForecastProvider({
    apiKey: "",
    model: "gpt-test",
  });
  assert.equal((await keyless.forecast(snapshot)).status, "not_connected");
  const cases: Array<[Response | Error, string]> = [
    [
      jsonResponse(
        { error: { message: "rate limited", type: "rate_limit_error" } },
        429,
      ),
      "rate_limited",
    ],
    [
      jsonResponse(
        { error: { message: "unavailable", type: "server_error" } },
        503,
      ),
      "unavailable",
    ],
    [
      jsonResponse({
        id: "resp_test",
        object: "response",
        created_at: 1,
        status: "completed",
        model: "gpt-test",
        output: [
          {
            id: "msg_test",
            type: "message",
            status: "completed",
            role: "assistant",
            content: [
              {
                type: "output_text",
                text: "not-json",
                annotations: [],
                logprobs: [],
              },
            ],
          },
        ],
        error: null,
        incomplete_details: null,
      }),
      "invalid_response",
    ],
    [new DOMException("Aborted", "AbortError"), "unavailable"],
  ];
  for (const [result, status] of cases) {
    const provider = createOpenAIForecastProvider({
      apiKey: "test-key",
      model: "gpt-test",
      fetchImpl: (async () => {
        if (result instanceof Error) throw result;
        return result;
      }) as typeof fetch,
    });
    assert.equal((await provider.forecast(snapshot)).status, status);
  }
});

test("structured-output validation rejects missing fields, confidence, ranges and invalid evidence", () => {
  for (const payload of [
    { direction: "bullish" },
    externalPayload({ confidence: 101 }),
    externalPayload({ sevenDay: { target: 160, low: 170, high: 180 } }),
    externalPayload({ bullFactors: [] }),
    externalPayload({ sources: [], researchPerformed: true }),
  ])
    assert.throws(() =>
      normalizeExternalForecast(payload, {
        provider: "openai",
        model: "gpt-test",
        snapshot,
      }),
    );
  assert.doesNotThrow(() =>
    normalizeExternalForecast(
      externalPayload({ researchPerformed: false, sources: [] }),
      { provider: "anthropic", model: "claude-test", snapshot },
    ),
  );
});
