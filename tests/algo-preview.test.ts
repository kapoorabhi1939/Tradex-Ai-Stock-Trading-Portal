import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sma, ema, crossoverAt } from "../lib/algo-preview/strategy";
import { syntheticCandles } from "../lib/algo-preview/data";
import {
  accountAt,
  advanceRun,
  backtest,
  createRun,
  pauseRun,
  performance,
  startRun,
  validateConfig,
} from "../lib/algo-preview/engine";
import { algoPreviewAllowed } from "../lib/algo-preview/access";
import {
  DEFAULT_CONFIG,
  type Candle,
  type Config,
  type Run,
} from "../lib/algo-preview/types";
const candles = (values: number[]): Candle[] =>
  values.map((close, i) => ({
    time: `2025-01-${String(i + 1).padStart(2, "0")}`,
    open: close + 1,
    high: close + 2,
    low: close - 1,
    close,
    volume: 10000,
  }));
const sample = candles([30, 20, 10, 20, 30, 40, 30, 20, 10, 20, 30]);
const config: Config = {
  ...DEFAULT_CONFIG,
  shortPeriod: 2,
  longPeriod: 3,
  capital: 1000,
  sizePercent: 50,
  fee: 1,
  slippageBps: 10,
};
const through = (run: Run, data: Candle[], i: number) => {
  let r = startRun(run);
  while (r.cursor < i) r = advanceRun(r, data);
  return r;
};
test("synthetic OHLCV is reproducible, finite, ordered and different across the three tickers", () => {
  for (const symbol of ["AAPL", "TSLA", "NVDA"] as const) {
    const a = syntheticCandles(symbol);
    assert.deepEqual(a, syntheticCandles(symbol));
    assert.equal(a.length, 320);
    a.forEach((c, i) => {
      assert.ok(c.high >= Math.max(c.open, c.close));
      assert.ok(c.low <= Math.min(c.open, c.close));
      assert.ok(c.low > 0 && c.volume > 0);
      if (i) assert.ok(c.time > a[i - 1].time);
    });
  }
  assert.notDeepEqual(syntheticCandles("AAPL"), syntheticCandles("TSLA"));
});
test("SMA waits for warmup and calculates rolling means exactly", () => {
  assert.deepEqual(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  assert.deepEqual(sma([9, 9], 3), [null, null]);
  assert.throws(() => sma([1], 1));
});
test("EMA seeds with SMA and follows alpha=2/(period+1)", () => {
  assert.deepEqual(ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  assert.deepEqual(ema([2, 2, 2, 6], 3), [null, null, 2, 4]);
});
test("only actual closed-candle crossovers generate signals; no repeated trend orders", () => {
  assert.equal(crossoverAt(sample, config, 2), null);
  assert.equal(crossoverAt(sample, config, 3), null);
  assert.equal(crossoverAt(sample, config, 4)?.side, "BUY");
  assert.equal(crossoverAt(sample, config, 5), null);
  assert.equal(crossoverAt(sample, config, 7)?.side, "SELL");
});
test("future data cannot change past signals, orders or equity", () => {
  const altered = sample.map((c, i) =>
    i > 5 ? { ...c, open: 999, high: 1000, low: 1, close: 900 } : c,
  );
  assert.deepEqual(
    crossoverAt(sample, config, 4),
    crossoverAt(altered, config, 4),
  );
  assert.deepEqual(
    through(createRun(config, sample), sample, 5),
    through(createRun(config, altered), altered, 5),
  );
});
test("signal queues at close and fills only at the next open with adverse slippage and fees", () => {
  let run = through(createRun(config, sample), sample, 4);
  assert.equal(run.orders[0].status, "queued");
  assert.equal(run.quantity, 0);
  assert.equal(run.cash, 1000);
  run = advanceRun(run, sample);
  assert.equal(run.orders[0].fillIndex, 5);
  assert.equal(run.orders[0].price, 41.041);
  assert.equal(run.orders[0].quantity, 12);
  assert.equal(run.cash, 506.51);
  assert.equal(run.entryCost, 493.49);
});
test("sell closes only owned shares and realizes P&L net of both fees", () => {
  const run = through(createRun(config, sample), sample, 8);
  const sell = run.orders.find((o) => o.side === "SELL")!;
  assert.equal(sell.price, 10.989);
  assert.equal(sell.quantity, 12);
  assert.equal(sell.realizedPnl, -362.62);
  assert.equal(run.quantity, 0);
  assert.equal(run.cash, 637.38);
  assert.equal(run.fees, 2);
  assert.equal(run.realized, -362.62);
});
test("cash-only whole-share accounting stays finite with no shorts, borrowing or duplicate fills", () => {
  for (const symbol of ["AAPL", "TSLA", "NVDA"] as const) {
    const data = syntheticCandles(symbol);
    let run = startRun(
      createRun({ ...DEFAULT_CONFIG, symbol, sizePercent: 100 }, data),
    );
    while (run.status === "Running") {
      run = advanceRun(run, data);
      const a = accountAt(run, data[run.cursor].close);
      assert.ok(
        run.cash >= 0 && run.quantity >= 0 && Number.isInteger(run.quantity),
      );
      assert.ok(
        Math.abs(
          a.equity - run.config.capital - (run.realized + a.unrealized),
        ) <= 0.011,
      );
      assert.equal(
        new Set(run.orders.map((o) => o.id)).size,
        run.orders.length,
      );
      assert.ok(
        run.orders
          .filter((o) => o.status === "filled")
          .every((o) => o.fillIndex! > o.signalIndex),
      );
    }
  }
});
test("insufficient cash including fees rejects a purchase without fee or cash loss", () => {
  const r = through(
    createRun({ ...config, capital: 100, fee: 100 }, sample),
    sample,
    5,
  );
  assert.equal(r.orders[0].status, "rejected");
  assert.equal(r.cash, 100);
  assert.equal(r.fees, 0);
  assert.equal(r.quantity, 0);
});
test("pause/resume is immutable; repeated start is idempotent and completion cannot advance", () => {
  const initial = createRun(config, sample);
  assert.equal(advanceRun(initial, sample), initial);
  let run = through(initial, sample, 5);
  assert.equal(startRun(run), run);
  const paused = pauseRun(run);
  assert.equal(advanceRun(paused, sample), paused);
  run = through(startRun(paused), sample, sample.length - 1);
  assert.equal(run.status, "Complete");
  assert.equal(advanceRun(run, sample), run);
  assert.deepEqual(createRun(config, sample), initial);
});
test("replay and backtest match exactly for all symbols, SMA/EMA and parameter/cost sets", () => {
  for (const symbol of ["AAPL", "TSLA", "NVDA"] as const)
    for (const strategy of ["sma", "ema"] as const)
      for (const [shortPeriod, longPeriod, fee, slippageBps] of [
        [10, 30, 1, 5],
        [5, 20, 0, 0],
        [8, 40, 1.25, 12],
      ]) {
        const c = {
          ...DEFAULT_CONFIG,
          symbol,
          strategy,
          shortPeriod,
          longPeriod,
          fee,
          slippageBps,
        };
        const data = syntheticCandles(symbol);
        assert.deepEqual(
          through(createRun(c, data), data, data.length - 1),
          backtest(c, data),
        );
      }
});
test("default synthetic demo produces a genuine buy and sell; changing parameters changes orders", () => {
  const data = syntheticCandles("AAPL"),
    a = backtest(DEFAULT_CONFIG, data),
    b = backtest({ ...DEFAULT_CONFIG, shortPeriod: 5, longPeriod: 20 }, data);
  assert.ok(a.orders.some((o) => o.status === "filled" && o.side === "BUY"));
  assert.ok(a.orders.some((o) => o.status === "filled" && o.side === "SELL"));
  assert.notDeepEqual(a.orders, b.orders);
});
test("flat zero-trade data has no invented win rate or profit factor", () => {
  const data = candles(Array(20).fill(30));
  const run = backtest(config, data),
    p = performance(run);
  assert.equal(run.orders.length, 0);
  assert.equal(accountAt(run, 30).net, 0);
  assert.equal(p.winRate, null);
  assert.equal(p.profitFactor, null);
  assert.equal(p.maxDrawdown, 0);
});
test("invalid parameters fail before a run can start", () => {
  for (const patch of [
    { shortPeriod: 0 },
    { shortPeriod: 3, longPeriod: 3 },
    { longPeriod: 151 },
    { capital: NaN },
    { fee: -1 },
    { fee: 1.001 },
    { capital: 1.001 },
    { sizePercent: 101 },
    { slippageBps: -1 },
    { strategy: "broker" },
  ])
    assert.ok(validateConfig({ ...config, ...patch } as Config, 320).length);
  assert.throws(() => createRun({ ...config, longPeriod: 20 }, sample));
});
test("open positions remain marked to market and a final signal never fills without another candle", () => {
  const data = sample.slice(0, 7),
    run = backtest(config, data);
  assert.ok(run.quantity > 0);
  assert.equal(performance(run).completed, 0);
  assert.equal(
    accountAt(run, data.at(-1)!.close).equity,
    Math.round((run.cash + run.quantity * data.at(-1)!.close) * 100) / 100,
  );
  const ending = backtest(config, sample);
  assert.equal(ending.orders.at(-1)!.status, "canceled");
});
test("drawdown uses equity peak-to-trough and closed-trade metrics handle breakeven", () => {
  const r = createRun(config, sample);
  r.equity = [1000, 1200, 900, 1100].map((equity, i) => ({
    time: sample[i].time,
    equity,
    benchmark: 1000,
  }));
  assert.equal(performance(r).maxDrawdown, 25);
  r.orders = [0, -50, 100].map((realizedPnl, i) => ({
    id: "closed-" + i,
    symbol: "AAPL",
    side: "SELL",
    signalIndex: i,
    signalTime: sample[i].time,
    status: "filled",
    quantity: 1,
    price: 100,
    fee: 0,
    realizedPnl,
  }));
  r.realized = 50;
  const p = performance(r);
  assert.equal(p.completed, 3);
  assert.equal(p.wins, 1);
  assert.equal(p.losses, 1);
  assert.equal(p.breakeven, 1);
  assert.ok(Math.abs(p.winRate! - 100 / 3) < 1e-10);
  assert.equal(p.profitFactor, 2);
  assert.equal(p.averagePnl, 50 / 3);
});
test("normal Production, hosted development and spoofed hosts cannot expose the route", () => {
  for (const env of [
    { NODE_ENV: "production" },
    { NODE_ENV: "test" },
    { NODE_ENV: "development", VERCEL: "1" },
    { NODE_ENV: "development", NETLIFY: "true" },
  ])
    assert.equal(algoPreviewAllowed(env, "127.0.0.1:3000"), false);
  for (const host of [
    "evil.test",
    "localhost.evil.test",
    "user@localhost",
    "localhost/path",
    null,
  ])
    assert.equal(algoPreviewAllowed({ NODE_ENV: "development" }, host), false);
  for (const host of ["127.0.0.1:3000", "localhost:3000", "[::1]:3000"])
    assert.equal(algoPreviewAllowed({ NODE_ENV: "development" }, host), true);
  assert.equal(
    algoPreviewAllowed(
      { NODE_ENV: "production", TRADEX_DEMO_DEPLOYMENT: "isolated" },
      "localhost",
    ),
    false,
  );
});
test("algo modules have no network/provider/broker/secret dependencies; route uses server gate", () => {
  for (const name of ["types", "data", "strategy", "engine", "access"]) {
    const text = readFileSync(`lib/algo-preview/${name}.ts`, "utf8");
    assert.doesNotMatch(
      text,
      /\bfetch\s*\(|@supabase|OPENAI_API_KEY|TWELVE_DATA_API_KEY|ib_insync/,
    );
  }
  const page = readFileSync("app/algo-preview/page.tsx", "utf8");
  assert.match(page, /algoPreviewAllowed/);
  assert.match(page, /notFound/);
  const ui = readFileSync("components/algo-preview/terminal.tsx", "utf8");
  assert.match(ui, /clearInterval/);
});
