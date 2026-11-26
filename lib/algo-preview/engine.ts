import { crossoverAt } from "./strategy";
import type { Candle, Config, Run, Order } from "./types";
export const cents = (n: number) => Math.round(n * 100) / 100;
export function validateConfig(config: Config, length: number): string[] {
  const errors: string[] = [];
  if (!/^[A-Z][A-Z0-9.]{0,9}$/.test(config.symbol))
    errors.push("Choose a valid ticker.");
  if (!["sma", "ema"].includes(config.strategy))
    errors.push("Choose SMA or EMA crossover.");
  if (
    !Number.isInteger(config.shortPeriod) ||
    config.shortPeriod < 2 ||
    config.shortPeriod > 100
  )
    errors.push("Short period must be an integer from 2 to 100.");
  if (
    !Number.isInteger(config.longPeriod) ||
    config.longPeriod <= config.shortPeriod ||
    config.longPeriod > 150 ||
    config.longPeriod >= length - 1
  )
    errors.push(
      "Long period must exceed short period, be at most 150 and leave replay candles.",
    );
  for (const [value, min, max, label] of [
    [config.capital, 100, 10000000, "Capital"],
    [config.sizePercent, 1, 100, "Position size"],
    [config.fee, 0, 1000, "Fee"],
    [config.slippageBps, 0, 100, "Slippage"],
  ] as const)
    if (!Number.isFinite(value) || value < min || value > max)
      errors.push(`${label} must be between ${min} and ${max}.`);
  for (const [value, label] of [
    [config.capital, "Capital"],
    [config.fee, "Fee"],
  ] as const)
    if (Number.isFinite(value) && Math.abs(value - cents(value)) > 1e-8)
      errors.push(`${label} must use at most two decimal places.`);
  return errors;
}
export function createRun(config: Config, candles: Candle[]): Run {
  const errors = validateConfig(config, candles.length);
  if (errors.length) throw Error(errors.join(" "));
  const cursor = config.longPeriod - 1,
    capital = cents(config.capital);
  return {
    config: { ...config, capital },
    cursor,
    status: "Idle",
    cash: capital,
    quantity: 0,
    entryPrice: 0,
    entryCost: 0,
    realized: 0,
    fees: 0,
    orders: [],
    signals: [],
    equity: [
      { time: candles[cursor].time, equity: capital, benchmark: capital },
    ],
    benchmarkQuantity: 0,
    benchmarkCash: capital,
  };
}
export const startRun = (run: Run): Run =>
  run.status === "Idle" || run.status === "Paused"
    ? { ...run, status: "Running" }
    : run;
export const pauseRun = (run: Run): Run =>
  run.status === "Running" ? { ...run, status: "Paused" } : run;
export function accountAt(run: Run, price: number) {
  const unrealized = run.quantity
    ? cents(run.quantity * price - run.entryCost)
    : 0;
  const equity = cents(run.cash + run.quantity * price);
  return {
    equity,
    unrealized,
    net: cents(equity - run.config.capital),
    returnPercent: (equity / run.config.capital - 1) * 100,
  };
}
// Pure paper-only execution adapter. Orders use next open + adverse slippage, never the signal close.
function fill(order: Order, run: Run, candle: Candle, index: number) {
  const { fee, slippageBps, sizePercent } = run.config;
  const price =
    Math.round(
      candle.open *
        (1 + ((order.side === "BUY" ? 1 : -1) * slippageBps) / 10000) *
        10000,
    ) / 10000;
  if (!Number.isFinite(price) || price <= 0)
    return {
      ...order,
      status: "rejected" as const,
      reason: "Invalid fill price.",
    };
  let quantity =
    order.side === "BUY"
      ? Math.max(0, Math.floor(((run.cash * sizePercent) / 100 - fee) / price))
      : run.quantity;
  if (order.side === "BUY")
    while (quantity > 0 && cents(quantity * price + fee) > run.cash) quantity--;
  if (quantity <= 0)
    return {
      ...order,
      status: "rejected" as const,
      reason:
        order.side === "BUY"
          ? "Insufficient virtual cash including fees."
          : "No shares available.",
    };
  const gross = cents(quantity * price);
  let realizedPnl: number | undefined;
  if (order.side === "BUY") {
    if (run.quantity !== 0)
      return {
        ...order,
        status: "rejected" as const,
        reason: "A long position is already open.",
      };
    run.cash = cents(run.cash - gross - fee);
    run.quantity = quantity;
    run.entryPrice = price;
    run.entryCost = cents(gross + fee);
  } else {
    if (quantity > run.quantity)
      return {
        ...order,
        status: "rejected" as const,
        reason: "Quantity exceeds owned shares.",
      };
    realizedPnl = cents(gross - fee - run.entryCost);
    run.cash = cents(run.cash + gross - fee);
    run.realized = cents(run.realized + realizedPnl);
    run.quantity = 0;
    run.entryPrice = 0;
    run.entryCost = 0;
  }
  run.fees = cents(run.fees + fee);
  return {
    ...order,
    status: "filled" as const,
    quantity,
    price,
    fee,
    time: candle.time,
    fillIndex: index,
    realizedPnl,
  };
}
export function advanceRun(previous: Run, candles: Candle[]): Run {
  if (previous.status !== "Running") return previous;
  if (previous.cursor >= candles.length - 1)
    return { ...previous, status: "Complete" };
  const run: Run = {
    ...previous,
    orders: previous.orders.map((o) => ({ ...o })),
    signals: [...previous.signals],
    equity: [...previous.equity],
  };
  const index = run.cursor + 1,
    candle = candles[index];
  if (index === run.config.longPeriod) {
    const p =
      Math.round(candle.open * (1 + run.config.slippageBps / 10000) * 10000) /
      10000;
    let q = Math.max(0, Math.floor((run.config.capital - run.config.fee) / p));
    while (q > 0 && cents(q * p + run.config.fee) > run.config.capital) q--;
    run.benchmarkQuantity = q;
    run.benchmarkCash = q
      ? cents(run.config.capital - cents(q * p) - run.config.fee)
      : run.config.capital;
  }
  run.orders = run.orders.map((o) =>
    o.status === "queued" && o.signalIndex < index
      ? fill(o, run, candle, index)
      : o,
  );
  run.cursor = index;
  const signal = crossoverAt(candles, run.config, index);
  if (signal) {
    run.signals.push(signal);
    if (
      (signal.side === "BUY" && run.quantity === 0) ||
      (signal.side === "SELL" && run.quantity > 0)
    ) {
      run.orders.push({
        id: `${run.config.symbol}-${run.config.strategy}-${index}-${signal.side}`,
        symbol: run.config.symbol,
        side: signal.side,
        signalIndex: index,
        signalTime: signal.time,
        status: index === candles.length - 1 ? "canceled" : "queued",
        quantity: 0,
        fee: 0,
        ...(index === candles.length - 1
          ? { reason: "Dataset ended; no next candle open." }
          : {}),
      });
    }
  }
  const { equity } = accountAt(run, candle.close);
  run.equity.push({
    time: candle.time,
    equity,
    benchmark: cents(run.benchmarkCash + run.benchmarkQuantity * candle.close),
  });
  if (index === candles.length - 1) run.status = "Complete";
  return run;
}
export function backtest(config: Config, candles: Candle[]): Run {
  let run = startRun(createRun(config, candles));
  while (run.status === "Running") run = advanceRun(run, candles);
  return run;
}
export function performance(run: Run) {
  const closed = run.orders.filter(
      (o) => o.status === "filled" && o.side === "SELL",
    ),
    wins = closed.filter((o) => o.realizedPnl! > 0),
    losses = closed.filter((o) => o.realizedPnl! < 0);
  let peak = run.config.capital,
    drawdown = 0;
  for (const p of run.equity) {
    peak = Math.max(peak, p.equity);
    drawdown = Math.max(drawdown, ((peak - p.equity) / peak) * 100);
  }
  const grossWins = wins.reduce((s, o) => s + o.realizedPnl!, 0),
    grossLoss = -losses.reduce((s, o) => s + o.realizedPnl!, 0);
  return {
    completed: closed.length,
    wins: wins.length,
    losses: losses.length,
    breakeven: closed.length - wins.length - losses.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : null,
    maxDrawdown: drawdown,
    averagePnl: closed.length ? run.realized / closed.length : null,
    profitFactor: grossLoss
      ? grossWins / grossLoss
      : grossWins
        ? Infinity
        : null,
  };
}
