import type { MarketCandle, MarketQuote } from "@/lib/market-data/types";

export type TrendDirection = "bullish" | "neutral" | "bearish";

export type TechnicalSnapshot = {
  symbol: string;
  companyName: string;
  currency: string;
  exchange: string;
  marketOpen: boolean | null;
  marketDataTimestamp: string;
  currentPrice: number;
  previousClose: number | null;
  dailyChange: number | null;
  dailyPercentChange: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
  averageVolume: number | null;
  relativeVolume: number | null;
  momentum5: number | null;
  momentum20: number | null;
  sma20: number | null;
  sma50: number | null;
  sma60: number | null;
  priceVsSma20: number | null;
  sma20VsSma60: number | null;
  rsi14: number | null;
  atr14: number | null;
  historicalVolatility: number | null;
  high20: number | null;
  low20: number | null;
  high52Week: number | null;
  low52Week: number | null;
  classicPivot: number | null;
  r1: number | null;
  r2: number | null;
  s1: number | null;
  s2: number | null;
  support: number | null;
  resistance: number | null;
  trend: TrendDirection;
  observations: number;
};

const finitePositive = (value: number) => Number.isFinite(value) && value > 0;

export function mean(values: number[]): number | null {
  if (!values.length || values.some((value) => !Number.isFinite(value)))
    return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function sma(values: number[], period: number): number | null {
  if (!Number.isInteger(period) || period <= 0 || values.length < period)
    return null;
  return mean(values.slice(-period));
}

export function momentum(values: number[], sessions: number): number | null {
  if (!Number.isInteger(sessions) || sessions <= 0 || values.length <= sessions)
    return null;
  const current = values.at(-1)!;
  const prior = values.at(-(sessions + 1))!;
  if (!finitePositive(current) || !finitePositive(prior)) return null;
  return (current / prior - 1) * 100;
}

export function rsi(values: number[], period = 14): number | null {
  if (!Number.isInteger(period) || period <= 0 || values.length <= period)
    return null;
  const window = values.slice(-(period + 1));
  if (window.some((value) => !finitePositive(value))) return null;
  let gains = 0;
  let losses = 0;
  for (let index = 1; index < window.length; index++) {
    const change = window[index] - window[index - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }
  const averageGain = gains / period;
  const averageLoss = losses / period;
  if (averageLoss === 0) return averageGain === 0 ? 50 : 100;
  return 100 - 100 / (1 + averageGain / averageLoss);
}

export function atr(bars: MarketCandle[], period = 14): number | null {
  if (!Number.isInteger(period) || period <= 0 || bars.length < period + 1)
    return null;
  const window = bars.slice(-(period + 1));
  if (
    window.some(
      (bar) =>
        !finitePositive(bar.high) ||
        !finitePositive(bar.low) ||
        !finitePositive(bar.close) ||
        bar.high < bar.low,
    )
  )
    return null;
  const ranges = window.slice(1).map((bar, index) => {
    const previousClose = window[index].close;
    return Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - previousClose),
      Math.abs(bar.low - previousClose),
    );
  });
  return mean(ranges);
}

export function historicalVolatility(
  values: number[],
  period = 20,
): number | null {
  if (!Number.isInteger(period) || period <= 1 || values.length < period + 1)
    return null;
  const window = values.slice(-(period + 1));
  if (window.some((value) => !finitePositive(value))) return null;
  const returns = window
    .slice(1)
    .map((value, index) => Math.log(value / window[index]));
  const average = mean(returns)!;
  const variance =
    returns.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    returns.length;
  return Math.sqrt(variance) * Math.sqrt(252) * 100;
}

export function relativeVolume(
  volumes: Array<number | null>,
  period = 20,
): { average: number | null; relative: number | null } {
  if (!Number.isInteger(period) || period <= 0 || volumes.length < period + 1)
    return { average: null, relative: null };
  const current = volumes.at(-1);
  const prior = volumes
    .slice(-(period + 1), -1)
    .filter(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value) && value >= 0,
    );
  if (
    typeof current !== "number" ||
    !Number.isFinite(current) ||
    current < 0 ||
    prior.length !== period
  )
    return { average: null, relative: null };
  const average = mean(prior);
  return {
    average,
    relative: average && average > 0 ? current / average : null,
  };
}

export function pivotPoints(bar: MarketCandle | null | undefined) {
  if (
    !bar ||
    !finitePositive(bar.high) ||
    !finitePositive(bar.low) ||
    !finitePositive(bar.close) ||
    bar.high < bar.low
  )
    return { pivot: null, r1: null, r2: null, s1: null, s2: null };
  const pivot = (bar.high + bar.low + bar.close) / 3;
  return {
    pivot,
    r1: 2 * pivot - bar.low,
    r2: pivot + (bar.high - bar.low),
    s1: 2 * pivot - bar.high,
    s2: pivot - (bar.high - bar.low),
  };
}

function extrema(values: number[], period: number, kind: "high" | "low") {
  if (values.length < period || values.some((value) => !finitePositive(value)))
    return null;
  const window = values.slice(-period);
  return kind === "high" ? Math.max(...window) : Math.min(...window);
}

export function classifyTrend(input: {
  current: number;
  sma20: number | null;
  sma50: number | null;
  momentum20: number | null;
}): TrendDirection {
  const { current, sma20, sma50, momentum20 } = input;
  if (sma20 === null || sma50 === null || momentum20 === null) return "neutral";
  if (current > sma20 && sma20 > sma50 && momentum20 > 0) return "bullish";
  if (current < sma20 && sma20 < sma50 && momentum20 < 0) return "bearish";
  return "neutral";
}

function closestLevel(
  current: number,
  candidates: Array<number | null>,
  side: "below" | "above",
) {
  const usable = candidates.filter(
    (value): value is number =>
      typeof value === "number" &&
      finitePositive(value) &&
      (side === "below" ? value < current : value > current),
  );
  if (!usable.length) return null;
  return side === "below" ? Math.max(...usable) : Math.min(...usable);
}

export function buildTechnicalSnapshot(
  quote: MarketQuote,
  bars: MarketCandle[],
): TechnicalSnapshot {
  if (!finitePositive(quote.price)) throw new Error("Invalid current price.");
  if (!bars.length || bars.some((bar) => !finitePositive(bar.close)))
    throw new Error("Valid price history is required.");

  const closes = bars.map((bar) => bar.close);
  const highs = bars.map((bar) => bar.high);
  const lows = bars.map((bar) => bar.low);
  const sma20 = sma(closes, 20);
  const sma50 = sma(closes, 50);
  const sma60 = sma(closes, 60);
  const momentum20 = momentum(closes, 20);
  const high20 = extrema(highs, 20, "high");
  const low20 = extrema(lows, 20, "low");
  const high52Week =
    bars.length >= 200
      ? extrema(highs, Math.min(252, bars.length), "high")
      : null;
  const low52Week =
    bars.length >= 200
      ? extrema(lows, Math.min(252, bars.length), "low")
      : null;
  const volume = relativeVolume(
    bars.map((bar) => bar.volume),
    20,
  );
  const pivots = pivotPoints(bars.at(-1));
  const support = closestLevel(
    quote.price,
    [low20, pivots.s1, pivots.s2, sma20, sma50],
    "below",
  );
  const resistance = closestLevel(
    quote.price,
    [high20, pivots.r1, pivots.r2, sma20, sma50],
    "above",
  );

  return {
    symbol: quote.symbol,
    companyName: quote.name,
    currency: quote.currency,
    exchange: quote.exchange,
    marketOpen: quote.marketOpen,
    marketDataTimestamp: quote.timestamp,
    currentPrice: quote.price,
    previousClose: quote.previousClose,
    dailyChange: quote.change,
    dailyPercentChange: quote.percentChange,
    open: quote.open,
    high: quote.high,
    low: quote.low,
    volume: quote.volume,
    averageVolume: volume.average,
    relativeVolume: volume.relative,
    momentum5: momentum(closes, 5),
    momentum20,
    sma20,
    sma50,
    sma60,
    priceVsSma20: sma20 && sma20 > 0 ? (quote.price / sma20 - 1) * 100 : null,
    sma20VsSma60:
      sma20 && sma60 && sma60 > 0 ? (sma20 / sma60 - 1) * 100 : null,
    rsi14: rsi(closes, 14),
    atr14: atr(bars, 14),
    historicalVolatility: historicalVolatility(closes, 20),
    high20,
    low20,
    high52Week,
    low52Week,
    classicPivot: pivots.pivot,
    r1: pivots.r1,
    r2: pivots.r2,
    s1: pivots.s1,
    s2: pivots.s2,
    support,
    resistance,
    trend: classifyTrend({
      current: quote.price,
      sma20,
      sma50,
      momentum20,
    }),
    observations: bars.length,
  };
}
