import test from "node:test";
import assert from "node:assert/strict";
import sessions from "../lib/index-forecast/us-sessions.json";
import {
  parseIndexInput,
  type IndexInput,
  type InstrumentSnapshot,
} from "../lib/index-forecast/contracts";
import { closingForecast } from "../lib/index-forecast/baseline";
import { quantitativeReviews, reviewIndex } from "../lib/index-forecast/agents";
import { verifiedProxy } from "../lib/index-forecast/normalize";
import {
  targetSession,
  sessionOn,
  nyDate,
} from "../lib/index-forecast/calendar";
import { LIVE_STAGES } from "../lib/agent-preview/live-contracts";

const input: IndexInput = {
  index: "SPX",
  mode: "proxy",
  source: "saved",
  review: false,
};
function snapshot(): InstrumentSnapshot {
  const daily = sessions.sessions
    .filter(
      (session) => session.date >= "2026-01-01" && session.date <= "2026-11-18",
    )
    .map((session, index) => {
      const close = 500 + index * 0.05 + Math.sin(index / 8) * 3;
      return {
        date: session.date,
        open: close - 0.2,
        high: close + 1,
        low: close - 1,
        close,
        volume: 100000,
      };
    });
  return {
    index: "SPX",
    symbol: "SPY",
    name: "Verified fixture ETF",
    type: "ETF",
    exchange: "NYSE",
    mic: "ARCX",
    currency: "USD",
    retrievedAt: "2026-11-19T16:10:00Z",
    daily,
    intraday: [
      {
        date: "2026-11-19T16:00:00Z",
        open: 510,
        high: 512,
        low: 509,
        close: 511,
        volume: 1000,
      },
    ],
  };
}
test("calendar handles weekends, holidays, DST, early close and exact close transition", () => {
  assert.equal(
    targetSession(new Date("2026-11-21T15:00:00Z")).date,
    "2026-11-23",
  );
  assert.equal(
    targetSession(new Date("2026-11-26T15:00:00Z")).date,
    "2026-11-27",
  );
  assert.equal(
    targetSession(new Date("2026-11-27T17:59:59Z")).close,
    "2026-11-27T18:00:00Z",
  );
  assert.equal(
    targetSession(new Date("2026-11-27T18:00:00Z")).date,
    "2026-11-30",
  );
  assert.equal(sessionOn("2026-07-03"), undefined);
  assert.equal(sessionOn("2026-03-06")?.open, "2026-03-06T14:30:00Z");
  assert.equal(sessionOn("2026-03-09")?.open, "2026-03-09T13:30:00Z");
  assert.equal(nyDate(new Date("2026-11-20T01:00:00Z")), "2026-11-19");
  assert.throws(() => targetSession(new Date("2030-01-01")));
});
test("proxy identity checks reject SPX stock collisions and index/ETF substitution", () => {
  const raw = {
    meta: {
      symbol: "SPY",
      type: "ETF",
      interval: "1day",
      currency: "USD",
      exchange: "NYSE",
      mic_code: "ARCX",
      exchange_timezone: "America/New_York",
    },
    values: [
      {
        datetime: "2026-11-18",
        open: "510",
        high: "512",
        low: "509",
        close: "511",
        volume: "1000",
      },
    ],
  };
  assert.equal(verifiedProxy("SPX", raw, "1day")[0].close, 511);
  for (const patch of [
    { symbol: "SPX", type: "Common Stock", mic_code: "XLON" },
    { type: "Index" },
    { currency: "GBp" },
    { mic_code: "XNAS" },
    { interval: "5min" },
  ])
    assert.throws(() =>
      verifiedProxy("SPX", { ...raw, meta: { ...raw.meta, ...patch } }, "1day"),
    );
  assert.throws(() =>
    verifiedProxy("SPX", { status: "error", code: 403 }, "1day"),
  );
  assert.throws(() => parseIndexInput({ ...input, index: "SPY" }));
});
test("baseline preserves traceable prices, empirical evaluation and five independent review roles", () => {
  const report = quantitativeReviews(
    closingForecast(input, snapshot(), new Date("2026-11-19T16:10:00Z")),
  );
  assert.equal(report.target?.date, "2026-11-19");
  assert.equal(report.observation?.timestamp, "2026-11-19T16:05:00.000Z");
  assert.equal(report.observation?.level, 511);
  assert.equal(report.instrument?.type, "ETF");
  assert.ok(
    report.estimate!.lower <= report.estimate!.close &&
      report.estimate!.close <= report.estimate!.upper,
  );
  assert.ok(report.evaluation!.samples > 100);
  assert.deepEqual(
    report.agents.map((agent) => agent.stage),
    LIVE_STAGES,
  );
  assert.ok(
    report.agents[2].findings.some((item) =>
      item.includes("SEC analysis is excluded"),
    ),
  );
  assert.equal(report.traces.length, 0);
});
test("stale, missing intraday and inadequate daily data fail without invented observations", () => {
  assert.throws(
    () =>
      closingForecast(
        input,
        { ...snapshot(), intraday: [] },
        new Date("2026-11-19T16:10:00Z"),
      ),
    /Missing completed intraday/,
  );
  assert.throws(
    () => closingForecast(input, snapshot(), new Date("2026-11-19T17:10:00Z")),
    /20 minutes/,
  );
  const stale = snapshot();
  stale.daily.pop();
  assert.throws(
    () => closingForecast(input, stale, new Date("2026-11-19T13:00:00Z")),
    /stale/,
  );
  assert.throws(
    () =>
      closingForecast(
        input,
        { ...snapshot(), daily: snapshot().daily.slice(-30) },
        new Date("2026-11-19T13:00:00Z"),
      ),
    /Insufficient/,
  );
});
test("before-open and after-close forecasts target the correct session without future daily leakage", () => {
  const data = snapshot();
  const base = closingForecast(input, data, new Date("2026-11-19T13:00:00Z"));
  const appended = {
    ...data,
    daily: [
      ...data.daily,
      {
        date: "2026-11-19",
        open: 9999,
        high: 9999,
        low: 9999,
        close: 9999,
        volume: 1,
      },
    ],
  };
  assert.deepEqual(
    closingForecast(input, appended, new Date("2026-11-19T13:00:00Z")).estimate,
    base.estimate,
  );
  assert.equal(base.observation?.kind, "completed daily close");
  appended.daily.at(-1)!.close = 512;
  const next = closingForecast(
    input,
    appended,
    new Date("2026-11-19T21:01:00Z"),
  );
  assert.equal(next.target?.date, "2026-11-20");
  assert.equal(next.observation?.level, 512);
});
test("index OpenAI review resumes a failed agent without changing numerical baseline", async () => {
  let failed = false;
  const calls: string[] = [];
  const forecast = quantitativeReviews(
    closingForecast(input, snapshot(), new Date("2026-11-19T16:10:00Z")),
  );
  const model = {
    name: "mock",
    async run(task: Parameters<Parameters<typeof reviewIndex>[1]["run"]>[0]) {
      calls.push(task.stage);
      if (task.stage === "risk" && !failed) {
        failed = true;
        throw Error("OpenAI request timed out.");
      }
      const rows = await task.tools.get_verified_index_evidence.invoke(
        undefined,
        new AbortController().signal,
      );
      task.onTool(
        {
          name: "get_verified_index_evidence",
          callId: task.stage,
          status: "completed",
          durationMs: 0,
          evidenceIds: rows.map((row) => row.id),
        },
        rows,
      );
      return {
        assessment: "mixed / neutral evidence" as const,
        uncertainty: "material" as const,
        evidenceIds: [rows[0].id],
        missingIds: [],
      };
    },
  };
  let partial = await reviewIndex(
    forecast,
    model,
    new AbortController().signal,
    () => {},
  );
  assert.equal(partial.traces.at(-1)?.status, "failed");
  partial = await reviewIndex(
    partial,
    model,
    new AbortController().signal,
    () => {},
  );
  assert.deepEqual(partial.estimate, forecast.estimate);
  assert.deepEqual(calls, [
    "scanner",
    "technical",
    "research",
    "risk",
    "risk",
    "coordinator",
  ]);
});

test("API origin guard works behind Next.js while rejecting other origins and missing Origin", async () => {
  const { privatePost } = await import("../lib/research-policy");
  const request = (
    origin?: string,
    host = "127.0.0.1:3000",
    site = "same-origin",
  ) =>
    new Request("http://localhost:3000/api/index-forecast", {
      method: "POST",
      headers: { host, "sec-fetch-site": site, ...(origin ? { origin } : {}) },
    });
  assert.equal(privatePost(request("http://127.0.0.1:3000")), true);
  assert.equal(
    privatePost(request("https://tradexinsights.com", "tradexinsights.com")),
    true,
  );
  assert.equal(privatePost(request("https://other.test")), false);
  assert.equal(privatePost(request()), false);
  assert.equal(
    privatePost(
      request("http://127.0.0.1:3000", "127.0.0.1:3000", "cross-site"),
    ),
    false,
  );
});

test("forecast response validation rejects altered numerical targets, future timestamps and invented intervals", async () => {
  const { validateForecast } = await import("../lib/index-forecast/validate");
  const forecast = closingForecast(
    input,
    snapshot(),
    new Date("2026-11-19T16:10:00Z"),
  );
  assert.equal(validateForecast(forecast), forecast);
  assert.throws(() =>
    validateForecast({
      ...forecast,
      estimate: { ...forecast.estimate!, close: 1e9 },
    }),
  );
  assert.throws(() =>
    validateForecast({
      ...forecast,
      estimate: { ...forecast.estimate!, lower: -100 },
    }),
  );
  assert.throws(() =>
    validateForecast({
      ...forecast,
      observation: {
        ...forecast.observation!,
        timestamp: "2027-01-01T00:00:00Z",
      },
    }),
  );
});
