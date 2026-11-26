import test from "node:test";
import assert from "node:assert/strict";
import { syntheticCandles } from "../lib/algo-preview/data";
import {
  commonCutoff,
  discover,
  type DiscoverySnapshot,
} from "../lib/agent-preview/discovery";
import type { AgentTask } from "../lib/agent-preview/live-model";
import { parseLiveInput } from "../lib/agent-preview/live-contracts";
import type { LiveSeries } from "../lib/agent-preview/live-market";
import { createSecResearch } from "../lib/agent-preview/sec";
import {
  discoveryUniverse,
  type LiveSymbol,
} from "../lib/agent-preview/universe";

const input = parseLiveInput(
  {
    symbol: "MSFT",
    start: "2025-01-02",
    end: "2026-03-25",
    strategy: "ema",
    fee: 1,
    slippageBps: 5,
  },
  "2026-03-26",
);
const series = (symbol: LiveSymbol, drop = 0): LiveSeries => {
  const bars = syntheticCandles("AAPL")
    .slice(drop)
    .map(({ time, ...bar }) => ({ ...bar, date: time }));
  return {
    symbol,
    bars,
    adjustment: "splits",
    gaps: [],
    stale: false,
    retrievedAt: "2026-03-26T00:00:00Z",
    source: {
      id: "market-" + symbol.toLowerCase(),
      title: "Test history",
      date: bars.at(-1)!.date,
      kind: "historical",
    },
  };
};
const noSec = createSecResearch(async () => {
  throw Error("No SEC calls expected");
});
const noModel = {
  name: "mock",
  async run() {
    assert.fail("No model dispatch expected");
  },
};

test("discovery supports 20 curated stocks and a validated configured subset", () => {
  assert.equal(discoveryUniverse().length, 20);
  assert.deepEqual(discoveryUniverse("jpm, AAPL, JPM"), ["JPM", "AAPL"]);
  assert.throws(() => discoveryUniverse("JPM,OTHER"));
  assert.equal(input.config.symbol, "MSFT");
});

test("all scores use one shared cutoff and the credit cap leaves explicit unscanned stocks", async () => {
  const first = series("JPM"),
    second = series("MSFT", 12);
  const cutoff = commonCutoff([first, second]);
  assert.equal(
    cutoff,
    second.bars[Math.floor(second.bars.length * 0.7) - 1].date,
  );
  const result = await discover(
    input,
    {
      universe: ["JPM", "MSFT", "AAPL"],
      creditLimit: 1,
      researchLimit: 0,
      model: noModel,
      sec: noSec,
      async market({ symbol }, _, credit) {
        if (symbol === "MSFT") credit();
        return symbol === "JPM" ? first : second;
      },
    },
    new AbortController().signal,
    () => {},
  );
  assert.equal(result.marketCredits, 1);
  assert.equal(result.cutoff, cutoff);
  assert.equal(result.rows[2].status, "unscanned");
  assert.equal(result.status, "partial");
  assert.equal(result.screening, "local-cap");
  assert.equal(result.reports.length, 0);
  assert.equal(result.rows.filter((row) => row.rank).length, 2);
  assert.ok(result.methodology.includes("shared trading dates"));
});

test("provider quota denial leaves later symbols unscanned without a retry", async () => {
  let calls = 0;
  const result = await discover(
    input,
    {
      universe: ["JPM", "MSFT", "AAPL"],
      creditLimit: 4,
      researchLimit: 0,
      model: noModel,
      sec: noSec,
      async market({ symbol }, _, credit) {
        calls++;
        if (symbol === "MSFT") throw Error("Twelve Data: Market data is busy.");
        credit();
        return series(symbol);
      },
    },
    new AbortController().signal,
    () => {},
  );
  assert.equal(calls, 2);
  assert.equal(result.screening, "provider-cap");
  assert.equal(result.marketCredits, 1);
  assert.deepEqual(
    result.rows.slice(1).map((row) => row.status),
    ["unscanned", "unscanned"],
  );
  assert.equal(result.finalists[0], "JPM");
});

test("discovery resumes a saved shortlist, second candidate and comparison without repeating verified work", async () => {
  const abort = new AbortController();
  const calls: string[] = [];
  let marketReads = 0;
  let failComparison = true;
  let saved: DiscoverySnapshot | undefined;
  const syntheticResearch = createSecResearch(async (url) => {
    const cik = Number(/([0-9]{10})\.json/.exec(url)?.[1]);
    return JSON.stringify({
      cik,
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
  });
  const dependencies = {
    universe: ["JPM", "AAPL"] as LiveSymbol[],
    creditLimit: 2,
    async market(
      { symbol }: typeof input,
      signal: AbortSignal,
      credit: () => void,
    ) {
      signal.throwIfAborted();
      marketReads++;
      credit();
      return series(symbol);
    },
    sec: syntheticResearch,
    model: {
      name: "offline fixture",
      async run(task: AgentTask) {
        calls.push(task.symbol + ":" + task.stage);
        const comparison = task.symbol.includes(",");
        if (comparison && failComparison) {
          failComparison = false;
          throw Error("OpenAI rate limit or credits unavailable.");
        }
        const [name, tool] = Object.entries(task.tools)[
          task.stage === "research" ? 1 : 0
        ];
        const evidence = await tool.invoke(
          undefined,
          new AbortController().signal,
        );
        task.onTool(
          {
            name,
            callId: "fixture",
            status: "completed",
            durationMs: 0,
            evidenceIds: evidence.map((row) => row.id),
          },
          evidence,
        );
        return {
          assessment: "mixed / neutral evidence" as const,
          uncertainty: "material" as const,
          evidenceIds: comparison
            ? evidence
                .filter((row) => row.id.startsWith("rank-"))
                .map((row) => row.id)
            : [evidence[0].id],
          missingIds: [],
        };
      },
    },
    onCheckpoint(next: DiscoverySnapshot) {
      saved = structuredClone(next);
      if (
        next.result.reports.length === 1 &&
        next.result.reports[0].status === "complete"
      )
        abort.abort();
    },
  };
  await assert.rejects(
    discover(input, dependencies, abort.signal, () => {}),
    /abort/,
  );
  assert.equal(saved?.result.reports[0].status, "complete");
  const firstRunId = saved?.result.reports[0].runId;
  const cutoff = saved?.result.cutoff;
  const firstCalls = calls.slice();
  const partial = await discover(
    input,
    dependencies,
    new AbortController().signal,
    () => {},
    saved,
  );
  assert.equal(partial.status, "partial");
  assert.equal(partial.reports.length, 2);
  assert.match(partial.comparisonTrace?.error ?? "", /rate limit/);
  const before = calls.length;
  const complete = await discover(
    input,
    dependencies,
    new AbortController().signal,
    () => {},
    saved,
  );
  assert.equal(complete.status, "complete");
  assert.equal(complete.cutoff, cutoff);
  assert.equal(complete.reports[0].runId, firstRunId);
  assert.equal(marketReads, 2);
  assert.equal(complete.marketCredits, 2);
  assert.deepEqual(calls.slice(before), [calls[before - 1]]);
  assert.equal(firstCalls.length, 5);
  assert.equal(complete.comparisonAttempts?.length, 1);
});
