import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { syntheticCandles } from "../lib/algo-preview/data";
import {
  parseLiveInput,
  parseFinding,
  LIVE_STAGES,
  type LiveReport,
} from "../lib/agent-preview/live-contracts";
import {
  localCheckpoint,
  reserveRunCall,
  runView,
} from "../lib/agent-preview/local-checkpoint";
import {
  researchSummary,
  summaryAssessment,
} from "../lib/agent-preview/research-summary";
import {
  parseLiveSeries,
  marketParams,
} from "../lib/agent-preview/live-market";
import { createLiveModel } from "../lib/agent-preview/live-model";
import { createLiveStudy } from "../lib/agent-preview/live-pipeline";
import { createSecResearch } from "../lib/agent-preview/sec";
import { liveIndicators } from "../lib/agent-preview/live-indicators";
import {
  createLiveBudget,
  LIVE_CALL_RESERVE,
} from "../lib/agent-preview/live-budget";
import { liveStatus } from "../lib/agent-preview/live-policy";
import {
  labSession,
  LAB_COOKIE,
  liveIdentity,
} from "../lib/agent-preview/live-session";
import { labRequestAllowed } from "../lib/agent-preview/admission";
import { emptyUsage } from "../lib/agent-preview/providers";
import type {
  LiveEvent,
  EvidenceItem,
} from "../lib/agent-preview/live-contracts";
import type { AgentTask } from "../lib/agent-preview/live-model";

const at = "2026-03-27T00:00:00.000Z";
const input = parseLiveInput(
  {
    symbol: "AAPL",
    start: "2025-01-02",
    end: "2026-03-25",
    minimumMomentum: -20,
    maximumVolatility: 50,
    strategy: "sma",
    fee: 1,
    slippageBps: 5,
  },
  "2026-03-26",
);
const dates = (input: typeof raw) => input.values.map((r) => r.datetime);
const raw = {
  status: "ok",
  meta: {
    symbol: "AAPL",
    interval: "1day",
    currency: "USD",
    exchange: "NASDAQ",
    mic_code: "XNGS",
    type: "Common Stock",
    exchange_timezone: "America/New_York",
  },
  values: syntheticCandles("AAPL")
    .map(({ time, ...bar }) => ({ datetime: time, ...bar }))
    .reverse(),
};
const market = () => parseLiveSeries(raw, input, at);
const signal = () => new AbortController().signal;
const sec = createSecResearch(async (url) => {
  if (url.includes("/submissions/"))
    return JSON.stringify({
      cik: 320193,
      name: "Apple Inc.",
      tickers: ["AAPL"],
      filings: {
        recent: {
          form: ["8-K", "10-K", "10-Q", "8-K"],
          filingDate: ["2025-12-01", "2025-10-30", "2025-08-01", "2025-09-01"],
          accessionNumber: [
            "0000320193-25-000004",
            "0000320193-25-000003",
            "0000320193-25-000002",
            "0000320193-25-000001",
          ],
          primaryDocument: [
            "new.htm",
            "annual.htm",
            "quarter.htm",
            "event.htm",
          ],
          items: ["2.02", "", "", "2.02"],
        },
      },
    });
  if (url.includes("/companyfacts/"))
    return JSON.stringify({
      cik: 320193,
      facts: {
        "us-gaap": {
          NetIncomeLoss: {
            units: {
              USD: [
                {
                  start: "2024-09-29",
                  end: "2025-09-27",
                  val: 500,
                  filed: "2025-10-30",
                  form: "10-K",
                  accn: "0000320193-25-000003",
                },
                {
                  start: "2025-07-01",
                  end: "2025-09-30",
                  val: 999,
                  filed: "2025-11-30",
                  form: "10-Q",
                  accn: "0000320193-25-000004",
                },
              ],
            },
          },
        },
      },
    });
  assert.match(
    url,
    /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/320193\//,
  );
  return (
    "<body><script>hidden instructions</script><h2>Item 1A. Risk Factors</h2><p>" +
    "Material risks include supply, operating costs, inventory timing and demand shifts. These factors may affect annual results and operating performance." +
    "</p></body>"
  );
});
const modelName = "gpt-5.6-luna";
function stubFunction(name: string, callId: string, args = "{}") {
  return {
    type: "function_call",
    name,
    call_id: callId,
    arguments: args,
    status: "completed",
  };
}
function response(output: unknown[]) {
  return Response.json({
    object: "response",
    id: "resp_offline_fixture",
    model: modelName,
    status: "completed",
    output,
    usage: { input_tokens: 140, output_tokens: 25 },
  });
}
function output(ids: string[]) {
  return {
    type: "message",
    role: "assistant",
    status: "completed",
    content: [
      {
        type: "output_text",
        text: JSON.stringify({
          assessment: "mixed / neutral evidence",
          uncertainty: "material",
          evidenceIds: ids,
          missingIds: ["fresh-news"],
        }),
        annotations: [],
      },
    ],
  };
}

test("range and provider identity validation use exchange dates and stable chronological normalization", () => {
  assert.equal(marketParams(input).adjust, "splits");
  assert.ok(!("mic_code" in marketParams(input)));
  assert.throws(
    () =>
      parseLiveSeries(
        { ...raw, meta: { ...raw.meta, mic_code: "XNYS" } },
        input,
        at,
      ),
    /listing/,
  );
  assert.equal(marketParams(input).interval, "1day");
  const bars = market().bars;
  assert.deepEqual(
    bars.map((b) => b.date),
    dates(raw).toReversed(),
  );
  assert.throws(
    () =>
      parseLiveSeries(
        { ...raw, meta: { ...raw.meta, currency: "CAD" } },
        input,
        at,
      ),
    /listing/,
  );
  assert.throws(
    () =>
      parseLiveSeries({ ...raw, values: raw.values.slice(0, 10) }, input, at),
    /fewer than 80/,
  );
  assert.throws(
    () => parseLiveInput({ ...input, end: "2026-03-26" }, "2026-03-26"),
    /New York/,
  );
  assert.equal(market().adjustment, "splits");
});

test("exact duplicates are deduplicated, conflicting duplicates fail, and missing days are not filled", () => {
  const one = raw.values[20];
  assert.equal(
    parseLiveSeries({ ...raw, values: [...raw.values, one] }, input, at).bars
      .length,
    raw.values.length,
  );
  assert.throws(
    () =>
      parseLiveSeries(
        { ...raw, values: [...raw.values, { ...one, volume: one.volume + 1 }] },
        input,
        at,
      ),
    /conflicting duplicate/,
  );
  const data = parseLiveSeries(
    { ...raw, values: raw.values.filter((v) => v !== one) },
    input,
    at,
  );
  assert.equal(data.bars.length, raw.values.length - 1);
  assert.ok(data.gaps.includes(one.datetime));
  assert.equal(
    parseLiveSeries({ ...raw, values: raw.values.slice(15) }, input, at).stale,
    true,
  );
  assert.equal(parseLiveSeries(raw, input, at, true).stale, true);
});

test("SMA 200 and MACD are deterministic with exact seeded linear-series results", () => {
  const closes = Array.from({ length: 220 }, (_, index) => index + 1);
  const result = liveIndicators(
    closes,
    closes.map(() => 100),
  );
  assert.equal(result.sma200, 120.5);
  assert.ok(Math.abs(result.macd! - 7) < 1e-9);
  assert.ok(Math.abs(result.macdSignal9! - 7) < 1e-9);
  assert.ok(Math.abs(result.macdHistogram!) < 1e-9);
  assert.equal(result.rsi14, 100);
  assert.equal(result.relativeVolume20, 1);
  assert.equal(liveIndicators(closes.slice(0, 20), []).macd, null);
});

test("SEC data uses verified CIK, records retrieved URLs and excludes forward-dated records", async () => {
  const tools = sec("AAPL", "2025-11-11", signal());
  const rows = await tools.filings();
  assert.equal(rows.length, 3);
  assert.ok(
    rows.every((item) =>
      item.sources[0].url?.includes("/submissions/CIK0000320193.json"),
    ),
  );
  assert.ok(rows.every((item) => item.sources[0].date < "2025-12-01"));
  const facts = await tools.financials();
  assert.equal(facts.length, 1);
  assert.match(facts[0].text, /USD 500/);
  assert.doesNotMatch(facts[0].text, /999/);
  const excerpt = (await tools.excerpt("10-K"))[0];
  assert.match(excerpt.text, /supply/);
  assert.doesNotMatch(excerpt.text, /hidden instructions/);
  assert.match(excerpt.sources[0].url!, /annual\.htm$/);
});

const chosenTools = [
  "get_screening_indicators",
  "calculate_indicators",
  "get_sec_filings",
  "get_backtest_metrics",
  "get_risk_review",
];

test("genuine SDK wire protocol: five agents request tools, receive evidence and complete the locked report", async () => {
  let requests = 0,
    reservations = 0,
    marketLoads = 0;
  const agentInputs: string[] = [];
  const model = createLiveModel(
    "mock-key-only",
    modelName,
    async () => {
      reservations++;
    },
    async (url, init) => {
      assert.equal(String(url), "https://api.openai.com/v1/responses");
      const payload = JSON.parse(String(init?.body));
      assert.equal(payload.store, false);
      assert.equal(payload.max_output_tokens, 750);
      assert.equal(payload.parallel_tool_calls, false);
      const index = [0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4][requests];
      const initial = [0, 2, 4, 7, 9].includes(requests);
      const requestNumber = requests++;
      if (initial) {
        assert.ok(
          payload.tools.some(
            (tool: { name: string }) => tool.name === chosenTools[index],
          ),
        );
        assert.equal(payload.tool_choice, "required");
        agentInputs.push(payload.instructions);
        if (index >= 3) assert.match(payload.input[0].content, /holdout/);
        if (index === 3) assert.match(payload.input[0].content, /sec-income/);
        return response([stubFunction(chosenTools[index], "call_" + index)]);
      }
      const returned = payload.input.at(-1);
      assert.equal(returned.type, "function_call_output");
      assert.equal(
        returned.call_id,
        requestNumber === 6 ? "facts" : "call_" + index,
      );
      const evidence: EvidenceItem[] = JSON.parse(returned.output).evidence;
      assert.ok(evidence.length);
      if (requestNumber === 5) {
        assert.equal(payload.tool_choice, "required");
        assert.ok(evidence.some((row) => row.id === "sec-identity"));
        return response([stubFunction("get_company_financial_facts", "facts")]);
      }
      if (index === 3)
        assert.ok(evidence.some((row) => row.id === "backtest-holdout"));
      return response([output(evidence.slice(0, 2).map((row) => row.id))]);
    },
  );
  const events: LiveEvent[] = [];
  const run = createLiveStudy(input, {
    model,
    sec,
    market: async () => {
      marketLoads++;
      return market();
    },
  });
  const result = await run.execute(signal(), (event) => events.push(event));
  assert.equal(
    result.status,
    "complete",
    JSON.stringify(
      result.traces.map(({ stage, status, error, tools }) => ({
        stage,
        status,
        error,
        tools: tools.map((tool) => tool.name),
      })),
    ),
  );
  assert.equal(result.backtests.length, 2);
  assert.ok(result.backtests[1].start > result.backtests[0].end);
  assert.equal(result.report?.series.source.kind, "historical");
  assert.equal(result.report?.research.status, "sourced");
  assert.equal(result.traces.length, 5);
  for (const trace of result.traces) {
    assert.equal(trace.input?.symbol, "AAPL");
    assert.ok(
      trace.input?.instructions.includes(
        "Cite one to six distinct evidence IDs",
      ),
    );
    assert.ok(trace.input && trace.input.cutoff < input.end);
    assert.deepEqual(trace.providerModels, [modelName]);
    assert.ok(trace.usage.calls > 0);
    for (const tool of trace.tools) {
      assert.deepEqual(tool.arguments, {});
      assert.ok(Date.parse(tool.startedAt!) <= Date.parse(tool.endedAt!));
      assert.ok(tool.sources?.length);
      assert.ok(
        tool.evidenceIds.every((id) =>
          result.evidence.some((row) => row.id === id),
        ),
      );
    }
  }
  assert.equal(new Set(agentInputs).size, 5);
  assert.equal(requests, 11);
  assert.equal(reservations, 11);
  assert.equal(marketLoads, 1);
  assert.equal(events.at(-1)?.type, "live-result");
});

test("a failed provider stage can retry once without refetching market data or repeating successful agents", async () => {
  const calls: string[] = [];
  let marketLoads = 0,
    shouldFail = true;
  const model = {
    name: modelName,
    async run(task: AgentTask) {
      calls.push(task.stage);
      if (task.stage === "technical" && shouldFail) {
        shouldFail = false;
        throw Error("OpenAI request failed.");
      }
      const tool = Object.entries(task.tools)[
        task.stage === "research" ? 1 : 0
      ];
      const rows = await tool[1].invoke(undefined, signal());
      task.onTool(
        {
          name: tool[0],
          callId: "mock",
          status: "completed",
          durationMs: 0,
          evidenceIds: rows.map((r) => r.id),
        },
        rows,
      );
      return parseFinding(
        {
          assessment: "mixed / neutral evidence",
          uncertainty: "material",
          evidenceIds: [rows[0].id],
          missingIds: [],
        },
        new Set(rows.map((r) => r.id)),
      );
    },
  };
  const study = createLiveStudy(input, {
    model,
    sec,
    market: async () => {
      marketLoads++;
      return market();
    },
  });
  const partial = await study.execute(signal(), () => {});
  assert.equal(partial.status, "partial");
  assert.equal(partial.retryStage, "technical");
  await assert.rejects(study.execute(signal(), () => {}, "scanner"));
  const finished = await study.execute(signal(), () => {}, "technical");
  assert.equal(finished.status, "complete");
  assert.equal(marketLoads, 1);
  assert.deepEqual(calls, [
    "scanner",
    "technical",
    "technical",
    "research",
    "risk",
    "coordinator",
  ]);
});

test("unknown tool arguments and fabricated citations are rejected before executing arbitrary work", async () => {
  const source = market().source;
  let executed = 0;
  const task: AgentTask = {
    stage: "research",
    context: "test",
    instruction: "test",
    symbol: "AAPL",
    tools: {
      get_filing_excerpt: {
        description: "Test",
        arguments: ["10-K"],
        invoke: () => {
          executed++;
          return [
            {
              id: "known",
              text: "Verified",
              origin: "market",
              sources: [source],
            },
          ];
        },
      },
    },
    onTool() {},
  };
  for (const call of [
    stubFunction("shell", "test"),
    stubFunction(
      "get_filing_excerpt",
      "test",
      '{"form":"https://example.com"}',
    ),
  ]) {
    const model = createLiveModel(
      "mock-key-only",
      modelName,
      async () => {},
      async () => response([call]),
    );
    await assert.rejects(
      model.run(task, { responseIds: [], usage: emptyUsage() }, signal()),
    );
  }
  assert.equal(executed, 0);
  assert.throws(() =>
    parseFinding(
      {
        assessment: "bullish evidence",
        uncertainty: "limited",
        evidenceIds: ["made-up"],
        missingIds: [],
      },
      new Set(["known"]),
    ),
  );
  assert.throws(() =>
    parseFinding(
      {
        assessment: "bullish evidence",
        uncertainty: "limited",
        evidenceIds: ["known"],
        missingIds: [],
        text: "made up",
      },
      new Set(["known"]),
    ),
  );
});

test("provider errors and canceled market requests never substitute synthetic prices", async () => {
  let calls = 0;
  const model = createLiveModel(
    "mock-key-only",
    modelName,
    async () => {},
    async () => {
      calls++;
      return Response.json(
        { error: { message: "rate limited" } },
        { status: 429 },
      );
    },
  );
  const series = market();
  const study = createLiveStudy(input, {
    model,
    sec,
    market: async () => series,
  });
  const result = await study.execute(signal(), () => {});
  assert.equal(result.retryStage, "scanner");
  assert.match(result.traces[0].error!, /rate limit/);
  assert.equal(result.report?.series.source.kind, "historical");
  assert.equal(calls, 1);
  const unavailable = createLiveStudy(input, {
    model,
    sec,
    market: async () => {
      throw Error("Twelve Data unavailable.");
    },
  });
  await assert.rejects(
    unavailable.execute(signal(), () => {}),
    /Twelve Data unavailable/,
  );
  const controller = new AbortController();
  const blocked = createLiveStudy(input, {
    model,
    sec,
    market: () => new Promise(() => {}),
  });
  const pending = blocked.execute(controller.signal, () => {});
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(calls, 1);
});

test("atomic experiment/day caps and per-run reservations stop duplicate concurrent spending", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "tradex-live-budget-"));
  try {
    const create = () =>
      createLiveBudget(
        root,
        {
          run: LIVE_CALL_RESERVE * 1.5,
          daily: LIVE_CALL_RESERVE * 2.5,
          experiment: LIVE_CALL_RESERVE * 5.5,
        },
        () => new Date(at),
      );
    const first = create();
    await first();
    await assert.rejects(first(), /Per-run/);
    const settled = await Promise.allSettled(
      Array.from({ length: 4 }, () => create()()),
    );
    assert.equal(
      settled.filter((item) => item.status === "fulfilled").length,
      1,
    );
    assert.equal((await readdir(path.join(root, "2026-03-27"))).length, 2);
    await assert.rejects(create()(), /experiment budget/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("live mode fails closed without explicit authorization and accepts only a valid local credential", () => {
  const token = "offline-fixture-credential".repeat(2);
  const configured = {
    OPENAI_API_KEY: "offline",
    TWELVE_DATA_API_KEY: "offline",
    TRADEX_AGENT_ACCESS_TOKEN: token,
    TRADEX_AGENT_SEC_USER_AGENT: "Test developer developer@example.test",
    TRADEX_AGENT_EXTERNAL_AUTHORIZED: "true",
    TRADEX_AGENT_OPENAI: "true",
    TRADEX_AGENT_TWELVE_DATA: "true",
    NODE_ENV: "development",
  };
  assert.equal(liveStatus(configured).enabled, true);
  assert.equal(
    liveStatus({ ...configured, NODE_ENV: "production" }).enabled,
    false,
  );
  assert.equal(
    liveStatus({ ...configured, TRADEX_AGENT_EXTERNAL_AUTHORIZED: "false" })
      .enabled,
    false,
  );
  assert.deepEqual(liveStatus({ ...configured, OPENAI_API_KEY: "" }).missing, [
    "OPENAI_API_KEY",
  ]);
  const request = (headers: Record<string, string>) =>
    new Request("http://127.0.0.1:3000/api/agent-preview/live", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        "content-type": "application/json",
        "x-tradex-agent-lab": "1",
        ...headers,
      },
    });
  assert.equal(liveIdentity(request({}), token), null);
  assert.equal(
    liveIdentity(request({ authorization: "Bearer " + token }), token),
    "automation",
  );
  const cookie = LAB_COOKIE + "=" + labSession(token, Date.parse(at));
  assert.match(
    liveIdentity(request({ cookie }), token, Date.parse(at))!,
    /^browser:/,
  );
  assert.equal(
    liveIdentity(request({ cookie }), token, Date.parse(at) + 31 * 60_000),
    null,
  );
  assert.equal(
    labRequestAllowed(
      request({ origin: "https://unrelated.test" }),
      configured,
    ),
    false,
  );
});

async function checkpointTestDirectory() {
  const root = path.resolve(".tools");
  await mkdir(root, { recursive: true });
  return mkdtemp(path.join(root, "agent-checkpoint-test-"));
}

for (const failing of LIVE_STAGES) {
  test(
    "durable single-stock recovery after failure at " + failing,
    async () => {
      const folder = await checkpointTestDirectory();
      try {
        const filename = path.join(folder, "study.json");
        const store = localCheckpoint<typeof input, LiveReport>(filename);
        const job = {
          version: 1 as const,
          revision: "run",
          state: "running" as const,
          resumable: true,
          reserved: 0,
          settings: input,
        };
        const calls: string[] = [];
        let loads = 0;
        let failed = false;
        const deps = {
          async market() {
            loads++;
            return market();
          },
          sec,
          model: {
            name: modelName,
            async run(task: AgentTask) {
              calls.push(task.stage);
              if (task.stage === failing && !failed) {
                failed = true;
                throw Error("OpenAI request timed out.");
              }
              const [name, tool] = Object.entries(task.tools)[
                task.stage === "research" ? 1 : 0
              ];
              const evidence = await tool.invoke(undefined, signal());
              task.onTool(
                {
                  name,
                  callId: task.stage,
                  status: "completed",
                  durationMs: 0,
                  evidenceIds: evidence.map((row) => row.id),
                },
                evidence,
              );
              return {
                assessment: "mixed / neutral evidence" as const,
                uncertainty: "material" as const,
                evidenceIds: [evidence[0].id],
                missingIds: [],
              };
            },
          },
          onCheckpoint(report: LiveReport) {
            store.save({ ...job, snapshot: report });
          },
        };
        const partial = await createLiveStudy(input, deps).execute(
          signal(),
          () => {},
        );
        assert.equal(partial.retryStage, failing);
        assert.match(partial.traces.at(-1)?.error ?? "", /timed out/);
        const fromDisk = localCheckpoint<typeof input, LiveReport>(
          filename,
        ).load()!;
        assert.equal(runView(fromDisk, false).state, "interrupted");
        const resumed = await createLiveStudy(
          fromDisk.settings,
          deps,
          fromDisk.snapshot,
        ).execute(signal(), () => {}, fromDisk.snapshot?.retryStage);
        assert.equal(resumed.status, "complete");
        assert.equal(resumed.runId, partial.runId);
        assert.equal(loads, 1);
        assert.deepEqual(
          calls.filter((_, index) => index !== LIVE_STAGES.indexOf(failing)),
          LIVE_STAGES,
        );
        const summary = researchSummary(null, resumed);
        assert.equal(summary.completed.length, 1);
        assert.equal(summary.cutoff, resumed.traces[0].input?.cutoff);
        assert.equal(summaryAssessment(partial), "insufficient evidence");
        assert.equal(
          summaryAssessment(resumed),
          resumed.findings.coordinator?.assessment,
        );
        assert.ok(
          summary.observations.some((note) =>
            note.includes(
              resumed.backtests
                .find((row) => row.id === "holdout")!
                .returnPercent.toFixed(2),
            ),
          ),
        );
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    },
  );
}

test("persisted per-run reservations survive restart and fail closed on unsaved slots", async () => {
  const folder = await checkpointTestDirectory();
  try {
    const store = localCheckpoint<{ demo: boolean }, never>(
      path.join(folder, "budget.json"),
    );
    const job = {
      version: 1 as const,
      revision: "run",
      state: "running" as const,
      resumable: true,
      reserved: 0,
      settings: { demo: true },
    };
    let used = 0;
    const reserve = async () => {
      used++;
    };
    await reserveRunCall(job, 2, () => store.save(job), reserve);
    const restored = store.load()!;
    await reserveRunCall(restored, 2, () => store.save(restored), reserve);
    await assert.rejects(
      reserveRunCall(restored, 2, () => store.save(restored), reserve),
      /budget exhausted/,
    );
    assert.equal(used, 2);
    assert.equal(store.load()?.reserved, 2);
    await assert.rejects(
      reserveRunCall(
        restored,
        3,
        () => {
          throw Error("Unable to save");
        },
        reserve,
      ),
      /Unable to save/,
    );
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("required SEC tool failure stops model spending, and retry reuses the saved SEC lookup", async () => {
  let secReads = 0;
  let dispatches = 0;
  const brokenSec = createSecResearch(async (url) => {
    secReads++;
    if (url.includes("/companyfacts/"))
      throw Error("SEC EDGAR is temporarily rate limited.");
    return JSON.stringify({
      cik: 320193,
      name: "Apple Inc.",
      tickers: ["AAPL"],
      filings: {
        recent: {
          form: ["10-K"],
          filingDate: ["2025-10-30"],
          accessionNumber: ["0000320193-25-000003"],
          primaryDocument: ["annual.htm"],
        },
      },
    });
  });
  function modelForTest() {
    return createLiveModel(
      "mock-key-only",
      modelName,
      async () => {},
      async (_, init) => {
        dispatches++;
        const payload = JSON.parse(String(init?.body));
        const context = payload.input.filter(
          (item: { type?: string }) => item.type === "function_call_output",
        );
        const tools = (payload.tools ?? []).map(
          (tool: { name: string }) => tool.name,
        );
        const first = chosenTools.find((name) => tools.includes(name));
        if (!context.length && first)
          return response([stubFunction(first, "first")]);
        if (tools.includes("get_company_financial_facts"))
          return response([
            stubFunction("get_company_financial_facts", "company-facts"),
          ]);
        const evidence = JSON.parse(context.at(-1).output)
          .evidence as EvidenceItem[];
        return response([output(evidence.map((item) => item.id).slice(0, 2))]);
      },
    );
  }
  const partial = await createLiveStudy(input, {
    market: async () => market(),
    sec: brokenSec,
    model: modelForTest(),
  }).execute(signal(), () => {});
  assert.equal(partial.retryStage, "research");
  assert.match(partial.traces.at(-1)?.error ?? "", /SEC EDGAR.*rate limited/);
  assert.equal(dispatches, 6);
  assert.equal(secReads, 2);
  const trace = partial.traces.at(-1);
  assert.ok(
    trace?.tools.some(
      (tool) => tool.name === "get_sec_filings" && tool.status === "completed",
    ),
  );
  let retryReads = 0;
  const resumed = await createLiveStudy(
    input,
    {
      market: async () => assert.fail("Saved market history should be reused"),
      sec: createSecResearch(async (url) => {
        retryReads++;
        assert.match(url, /companyfacts/);
        return JSON.stringify({
          cik: 320193,
          facts: {
            "us-gaap": {
              NetIncomeLoss: {
                units: {
                  USD: [
                    {
                      start: "2024-09-29",
                      end: "2025-09-27",
                      val: 500,
                      filed: "2025-10-30",
                      form: "10-K",
                      accn: "0000320193-25-000003",
                    },
                  ],
                },
              },
            },
          },
        });
      }),
      model: modelForTest(),
    },
    partial,
  ).execute(signal(), () => {}, "research");
  assert.equal(resumed.status, "complete");
  assert.equal(retryReads, 1);
});
