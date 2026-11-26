import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DEFAULT_CONFIG } from "../lib/algo-preview/types";
import { backtest } from "../lib/algo-preview/engine";
import {
  DEFAULT_INPUT,
  STAGES,
  labInput,
  validateSelection,
  validateSeries,
  type LabEvent,
  type Reasoner,
} from "../lib/agent-preview/contracts";
import { fixtureMarket, archivedResearch } from "../lib/agent-preview/fixtures";
import { mockReasoner } from "../lib/agent-preview/providers";
import { runLab } from "../lib/agent-preview/orchestrator";
import {
  analyzeTechnical,
  analyzeResearch,
  assessRisk,
  coordinate,
  scanMarket,
  analysisWindow,
} from "../lib/agent-preview/stages";
import { runLabBacktest } from "../lib/agent-preview/backtest";
import {
  configuredModel,
  reserveExperimentRun,
  RUN_RESERVE_USD,
  MAX_MODEL_CALLS,
} from "../lib/agent-preview/budget";
import { createLabOpenAI } from "../lib/agent-preview/openai-adapter";
import {
  labCapabilities,
  labRequestAllowed,
  runAllowed,
  singleRun,
} from "../lib/agent-preview/admission";

const now = () => new Date("2026-11-13T00:00:00Z");
const signal = () => new AbortController().signal;
const options = {
  market: fixtureMarket,
  research: archivedResearch,
  reasoner: mockReasoner,
  now,
};
const fixture = async () => (await fixtureMarket.history("AAPL", signal()))!;
const evidence = [
  { id: "rsi", text: "RSI was 52.", sourceId: "synthetic-aapl" },
];
const model = configuredModel(undefined);

test("request schema rejects duplicate, unsupported, empty and invalid inputs", () => {
  for (const input of [
    { symbols: ["AAPL", "AAPL"] },
    { symbols: ["MSFT"] },
    { symbols: [] },
    { minimumMomentum: Infinity },
    { maximumVolatility: 151 },
    { data: "live" },
    { reasoning: "custom" },
    { minimumMomentum: "3" },
  ])
    assert.throws(() => labInput({ ...DEFAULT_INPUT, ...input }));
  assert.deepEqual(labInput(DEFAULT_INPUT), DEFAULT_INPUT);
});

test("series rejects mislabeling, missing bars, future bars and malformed OHLCV", async () => {
  const series = await fixture();
  assert.equal(validateSeries(series, "AAPL", "2026-11-13", "fixture"), series);
  assert.throws(() =>
    validateSeries(series, "AAPL", "2026-11-13", "twelve-data"),
  );
  assert.throws(() => validateSeries(series, "AAPL", "2026-01-01", "fixture"));
  assert.throws(() =>
    validateSeries(
      { ...series, bars: series.bars.slice(0, 30) },
      "AAPL",
      "2026-11-13",
      "fixture",
    ),
  );
  const bars = structuredClone(series.bars);
  bars[2].low = bars[2].high + 100;
  assert.throws(() =>
    validateSeries({ ...series, bars }, "AAPL", "2026-11-13", "fixture"),
  );
  bars[2] = { ...series.bars[2], open: 0.00001, low: 0.00001 };
  assert.throws(() =>
    validateSeries({ ...series, bars }, "AAPL", "2026-11-13", "fixture"),
  );
  bars[2] = { ...series.bars[1] };
  assert.throws(() =>
    validateSeries({ ...series, bars }, "AAPL", "2026-11-13", "fixture"),
  );
});

test("scanner calculates and sorts evidence; stricter screen can exclude every symbol", async () => {
  const series = await Promise.all(
    DEFAULT_INPUT.symbols.map(
      async (symbol) => (await fixtureMarket.history(symbol, signal()))!,
    ),
  );
  const scan = scanMarket(series, DEFAULT_INPUT, []);
  assert.equal(scan.candidates.length, 3);
  for (const item of scan.candidates) {
    const volume =
      item.relativeVolume === null
        ? 0
        : 2 * Math.max(-1, Math.min(1, item.relativeVolume - 1));
    assert.equal(
      item.score,
      Number(
        (
          item.momentum +
          0.5 * item.maGap -
          0.1 * item.volatility +
          volume
        ).toFixed(4),
      ),
    );
  }
  assert.deepEqual(
    scan.candidates,
    [...scan.candidates].sort((a, b) => b.score - a.score),
  );
  assert.equal(
    scanMarket(series, { ...DEFAULT_INPUT, minimumMomentum: 30 }, []).candidates
      .length,
    0,
  );
});

test("technical measurements use only the exploration window and admit absent volume", async () => {
  const series = await fixture();
  const technical = await analyzeTechnical(series, mockReasoner, signal());
  const split = analysisWindow(series).length;
  const bars = series.bars.map((bar, index) =>
    index < split
      ? bar
      : {
          ...bar,
          open: bar.open * 2,
          high: bar.high * 2,
          low: bar.low * 2,
          close: bar.close * 2,
        },
  );
  assert.deepEqual(
    await analyzeTechnical({ ...series, bars }, mockReasoner, signal()),
    technical,
  );
  const noVolume = {
    ...series,
    bars: series.bars.map((bar) => ({ ...bar, volume: null })),
  };
  assert.equal(
    (await analyzeTechnical(noVolume, mockReasoner, signal())).measurements
      .relativeVolume,
    null,
  );
  assert.equal(
    scanMarket([noVolume], DEFAULT_INPUT, []).candidates[0].relativeVolume,
    null,
  );
  assert.ok(
    technical.measurements.rsi14! >= 0 && technical.measurements.rsi14! <= 100,
  );
});

test("research reports dated vetted facts and rejects forward-dated or unsafe citations", async () => {
  const series = await fixture();
  const sourced = await analyzeResearch(
    series,
    archivedResearch,
    mockReasoner,
    signal(),
  );
  assert.equal(sourced.output.status, "sourced");
  assert.equal(sourced.output.facts[0].sourceId, sourced.sources[0].id);
  assert.equal(
    sourced.sources[0].url?.startsWith("https://www.apple.com/"),
    true,
  );
  for (const source of [
    { ...sourced.sources[0], date: "2099-01-01" },
    { ...sourced.sources[0], url: "javascript:alert(1)" },
  ]) {
    const unsupported = await analyzeResearch(
      series,
      {
        async lookup() {
          return [{ source, text: "Untrusted." }];
        },
      },
      mockReasoner,
      signal(),
    );
    assert.equal(unsupported.output.status, "unavailable");
    assert.equal(unsupported.sourceFailed, true);
    assert.deepEqual(unsupported.sources, []);
  }
});

test("model output cannot add prose, fake sources, or unknown evidence IDs", () => {
  assert.deepEqual(validateSelection({ evidenceIds: ["rsi"] }, evidence), [
    "rsi",
  ]);
  for (const value of [
    { evidenceIds: ["rsi"], statement: "New earnings." },
    { evidenceIds: ["invented"] },
    { evidenceIds: ["rsi", "rsi"] },
    { evidenceIds: [] },
    { evidenceIds: ["https://example.com"] },
  ])
    assert.throws(() => validateSelection(value, evidence));
});

test("risk metrics stay deterministic and stale data blocks coordinator handoff", async () => {
  const series = { ...(await fixture()), stale: true };
  const candidate = scanMarket([series], DEFAULT_INPUT, []).candidates[0];
  const technical = await analyzeTechnical(series, mockReasoner, signal());
  const { output: research, sources } = await analyzeResearch(
    series,
    archivedResearch,
    mockReasoner,
    signal(),
  );
  const risk = await assessRisk(
    series,
    candidate,
    research,
    mockReasoner,
    signal(),
  );
  const report = coordinate(
    candidate,
    series,
    technical,
    research,
    risk,
    sources,
  );
  assert.ok(risk.drawdown > 0);
  assert.equal(risk.blocked, true);
  assert.deepEqual(report.strategies, []);
  assert.throws(() => runLabBacktest(report, DEFAULT_CONFIG, "explore"));
});

test("all five stages run in order and emit only actual completed work", async () => {
  const events: LabEvent[] = [];
  const result = await runLab(DEFAULT_INPUT, {
    ...options,
    onEvent: (event) => events.push(event),
  });
  assert.equal(result.status, "completed");
  assert.deepEqual(
    result.logs
      .filter((log) => log.status === "completed")
      .map((log) => log.stage),
    [...STAGES],
  );
  assert.equal(result.logs.length, 10);
  assert.equal(events.at(-1)?.type, "result");
  assert.equal(result.reports.length, 3);
  assert.deepEqual(
    Object.fromEntries(
      result.reports.map(({ candidate, technical }) => [
        candidate.symbol,
        technical.trend,
      ]),
    ),
    { AAPL: "bullish", TSLA: "neutral", NVDA: "bearish" },
  );
  assert.equal(result.usage.calls, 0);
  assert.deepEqual(
    result.reports,
    (await runLab(DEFAULT_INPUT, options)).reports,
  );
});

test("scan-only and zero matches never invoke the model", async () => {
  const reasoner: Reasoner = {
    ...mockReasoner,
    select() {
      assert.fail("unexpected model call");
    },
  };
  const result = await runLab(DEFAULT_INPUT, {
    ...options,
    scanOnly: true,
    reasoner,
  });
  assert.deepEqual(
    result.logs.map((log) => log.stage),
    ["scanner", "scanner"],
  );
  const strict = await runLab(
    { ...DEFAULT_INPUT, minimumMomentum: 30 },
    { ...options, reasoner },
  );
  assert.deepEqual(strict.reports, []);
});

test("missing market evidence is isolated without a silent fixture fallback", async () => {
  const result = await runLab(DEFAULT_INPUT, {
    ...options,
    market: {
      history: (symbol, abort) =>
        symbol === "TSLA"
          ? Promise.reject(Error("offline"))
          : fixtureMarket.history(symbol, abort),
    },
  });
  assert.equal(result.status, "partial");
  assert.equal(result.reports.length, 2);
  assert.match(
    result.scan.excluded.find((item) => item.symbol === "TSLA")!.reason,
    /Unavailable/,
  );
});

test("old provider bars are marked stale even when the cache flag is false", async () => {
  const result = await runLab(
    { ...DEFAULT_INPUT, symbols: ["AAPL"], data: "twelve-data" },
    {
      ...options,
      market: {
        async history() {
          const series = await fixture();
          return {
            ...series,
            source: { ...series.source, kind: "historical" },
          };
        },
      },
    },
  );
  assert.equal(result.reports[0].risk.stale, true);
  assert.equal(result.reports[0].risk.blocked, true);
});

test("provider error or invented evidence leaves calculated report available", async () => {
  for (const select of [
    async () => {
      throw Error("provider rejected");
    },
    async () => ({ evidenceIds: ["invented"] }),
  ]) {
    const result = await runLab(DEFAULT_INPUT, {
      ...options,
      reasoner: { ...mockReasoner, select },
    });
    assert.equal(result.status, "partial");
    assert.equal(result.reports.length, 3);
    assert.ok(
      result.reports.every(
        (r) => r.technical.explanation.status === "unavailable",
      ),
    );
  }
});

test("run deadline and cancellation interrupt a non-cooperating provider", async () => {
  const keepAlive = setInterval(() => {}, 100);
  const never = { history: () => new Promise<null>(() => {}) };
  try {
    await assert.rejects(
      runLab(DEFAULT_INPUT, { ...options, market: never, timeoutMs: 10 }),
      { name: "TimeoutError" },
    );
    const abort = new AbortController();
    const events: LabEvent[] = [];
    const run = runLab(DEFAULT_INPUT, {
      ...options,
      market: never,
      signal: abort.signal,
      onEvent: (event) => events.push(event),
    });
    abort.abort();
    await assert.rejects(run, { name: "AbortError" });
    assert.ok(
      events.some(
        (event) => event.type === "stage" && event.log.status === "failed",
      ),
    );
    assert.ok(events.every((event) => event.type !== "result"));
  } finally {
    clearInterval(keepAlive);
  }
});

test("backtest reuses exact engine and holdout begins after the exploration cutoff", async () => {
  const result = await runLab(DEFAULT_INPUT, options);
  const report = result.reports.find((r) => r.candidate.symbol === "AAPL")!;
  const split = analysisWindow(report.series).length;
  for (const strategy of ["sma", "ema"] as const) {
    const config = { ...DEFAULT_CONFIG, strategy };
    const explore = runLabBacktest(report, config, "explore");
    assert.deepEqual(
      explore.run,
      backtest(
        config,
        report.series.bars.slice(0, split).map(({ date, volume, ...bar }) => ({
          time: date,
          ...bar,
          volume: volume ?? 0,
        })),
      ),
    );
    const holdout = runLabBacktest(report, config, "holdout");
    assert.equal(holdout.start, report.series.bars[split].date);
    assert.ok(
      holdout.run.orders.every(
        (order) =>
          order.signalTime >= holdout.start &&
          (!order.time || order.time > order.signalTime),
      ),
    );
    assert.equal(holdout.run.equity[0].equity, config.capital);
  }
  assert.throws(() =>
    runLabBacktest(report, { ...DEFAULT_CONFIG, longPeriod: 4 }, "explore"),
  );
});

test("loopback request and explicit provider permissions fail closed", () => {
  const request = (extra: Record<string, string | undefined> = {}) =>
    new Request("http://127.0.0.1:3000/api/agent-preview/run", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        "content-type": "application/json",
        "x-tradex-agent-lab": "1",
        ...Object.fromEntries(
          Object.entries(extra).filter((entry) => entry[1] !== undefined),
        ),
      },
    });
  const env = { NODE_ENV: "development" };
  assert.ok(labRequestAllowed(request(), env));
  assert.ok(
    labRequestAllowed(
      request({
        origin: "http://127.0.0.1:3000",
        "sec-fetch-site": "same-origin",
      }),
      env,
    ),
  );
  assert.ok(
    !labRequestAllowed(request(), {
      NODE_ENV: "production",
      TRADEX_AGENT_EXTERNAL_AUTHORIZED: "true",
    }),
  );
  assert.ok(!labRequestAllowed(request(), { ...env, VERCEL: "1" }));
  for (const header of [
    { host: "example.test" },
    { "x-forwarded-host": "example.test" },
    { origin: "https://example.test" },
    { "sec-fetch-site": "cross-site" },
    { "content-type": "text/plain" },
    { "x-tradex-agent-lab": "" },
  ])
    assert.ok(!labRequestAllowed(request(header), env));
  assert.deepEqual(
    labCapabilities({
      ...env,
      TRADEX_AGENT_OPENAI: "true",
      OPENAI_API_KEY: "unit-test-placeholder",
    }),
    { openai: false, market: false },
  );
  assert.ok(
    !runAllowed(
      { ...DEFAULT_INPUT, reasoning: "openai" },
      labCapabilities(env),
    ),
  );
});

test("concurrent run admission is exclusive and stale releases cannot admit another run", () => {
  const admission = singleRun();
  const release = admission.acquire()!;
  assert.equal(admission.acquire(), null);
  release();
  const release2 = admission.acquire()!;
  release();
  assert.equal(admission.acquire(), null);
  release2();
  assert.ok(admission.acquire());
});

test("experiment slots are atomic across concurrent reservations, durable and bounded", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "tradex-agent-"));
  try {
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () =>
        reserveExperimentRun(root, 2.5 * RUN_RESERVE_USD),
      ),
    );
    assert.equal(
      results.filter((result) => result.status === "fulfilled").length,
      2,
    );
    assert.deepEqual((await readdir(root)).sort(), ["run-1", "run-2"]);
    await assert.rejects(reserveExperimentRun(root, 2.5 * RUN_RESERVE_USD));
    await assert.rejects(reserveExperimentRun(root, 2.01));
    assert.throws(() => configuredModel("unpriced-model"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("official Responses request uses strict schema, no tools and bounded tokens, without network", async () => {
  let requests = 0;
  const provider = createLabOpenAI(
    "unit-test-placeholder",
    model,
    async (input, init) => {
      assert.equal(String(input), "https://api.openai.com/v1/responses");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.store, false);
      assert.equal(body.tools, undefined);
      assert.equal(body.max_output_tokens, 500);
      assert.equal(body.text.format.strict, true);
      assert.deepEqual(
        body.text.format.schema.properties.evidenceIds.items.enum,
        ["rsi"],
      );
      requests++;
      return Response.json({
        id: "resp_local_test",
        object: "response",
        status: "completed",
        model,
        output: [
          {
            type: "message",
            role: "assistant",
            status: "completed",
            content: [
              {
                type: "output_text",
                text: '{"evidenceIds":["rsi"]}',
                annotations: [],
              },
            ],
          },
        ],
        usage: { input_tokens: 100, output_tokens: 20 },
      });
    },
  );
  for (let i = 0; i < MAX_MODEL_CALLS; i++) {
    const output = await provider.select(
      "technical",
      "AAPL",
      evidence,
      signal(),
    );
    assert.deepEqual(output, { evidenceIds: ["rsi"] });
  }
  await assert.rejects(
    provider.select("technical", "AAPL", evidence, signal()),
    /limit/,
  );
  assert.equal(requests, MAX_MODEL_CALLS);
  assert.equal(provider.usage().inputTokens, 900);
  assert.equal(provider.usage().outputTokens, 180);
  assert.ok(provider.usage().estimatedUsd > 0);
});

test("ambiguous provider errors stop the run's paid requests and retain cost estimate", async () => {
  let requests = 0;
  const provider = createLabOpenAI("unit-test-placeholder", model, async () => {
    requests++;
    return Response.json(
      { error: { message: "provider unavailable" } },
      { status: 503 },
    );
  });
  await assert.rejects(
    provider.select("technical", "AAPL", evidence, signal()),
  );
  await assert.rejects(provider.select("risk", "AAPL", evidence, signal()));
  assert.equal(requests, 1);
  assert.ok(provider.usage().estimatedUsd > 0);
});
