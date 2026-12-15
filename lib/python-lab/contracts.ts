import type { Candle, Order, EquityPoint } from "../algo-preview/types";
export const PYTHON_SYMBOLS = [
  "AAPL",
  "TSLA",
  "NVDA",
  "JPM",
  "JNJ",
  "SPY",
  "QQQ",
  "DIA",
] as const;
export type PythonSettings = {
  symbol: string;
  strategy: "sma" | "ema" | "rsi";
  shortPeriod: number;
  longPeriod: number;
  rsiPeriod: number;
  rsiEntry: number;
  rsiExit: number;
  capital: number;
  sizePercent: number;
  fee: number;
  slippageBps: number;
  window: "full" | "explore" | "holdout" | "walk-forward";
  start: string;
  end: string;
};
export type PythonInput = {
  source: "fixture" | "saved" | "live";
  config: PythonSettings;
};
export const DEFAULT_PYTHON: PythonSettings = {
  symbol: "SPY",
  strategy: "sma",
  shortPeriod: 10,
  longPeriod: 30,
  rsiPeriod: 14,
  rsiEntry: 30,
  rsiExit: 60,
  capital: 100000,
  sizePercent: 90,
  fee: 1,
  slippageBps: 5,
  window: "full",
  start: "2025-01-01",
  end: "2026-11-18",
};
export type PythonResult = {
  engine: string;
  version: number;
  config: PythonSettings;
  window: {
    kind: string;
    firstTradeDate: string;
    lastDate: string;
    splitDate: string;
  };
  metrics: {
    startingEquity: number;
    finalEquity: number;
    returnPercent: number;
    maxDrawdown: number;
    executedOrders: number;
    closedTrades: number;
    winRate: number | null;
    fees: number;
    slippageCost: number;
    realizedPnl: number;
    openQuantity: number;
    buyHoldReturn: number;
    sharpe?: number | null;
    benchmarkSharpe?: number | null;
  };
  folds?: Array<{ warmupThrough: string; start: string; end: string; metrics: PythonResult["metrics"] }>;
  orders: Order[];
  equity: EquityPoint[];
  candles: Candle[];
  indicators: {
    fast?: (number | null)[];
    slow?: (number | null)[];
    rsi?: (number | null)[];
  };
  limitations: string[];
  data?: { source: string; retrievedAt: string | null; lastDate: string; sha256?: string };
};
export function parsePythonInput(raw: unknown): PythonInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid backtest settings.");
  const input = raw as PythonInput;
  const config = input.config;
  if (
    !["fixture", "saved", "live"].includes(input.source) ||
    !config ||
    Object.keys(raw).sort().join(",") !== "config,source" ||
    !PYTHON_SYMBOLS.some((symbol) => symbol === config.symbol) ||
    !["sma", "ema", "rsi"].includes(config.strategy) ||
    !["full", "explore", "holdout", "walk-forward"].includes(config.window)
  )
    throw Error("Select a supported instrument, strategy and test window.");
  const fields = Object.keys(DEFAULT_PYTHON).sort().join(",");
  if (Object.keys(config).sort().join(",") !== fields)
    throw Error("Unsupported strategy settings.");
  const ranges = {
    shortPeriod: [2, 100],
    longPeriod: [3, 150],
    rsiPeriod: [2, 100],
    rsiEntry: [5, 45],
    rsiExit: [50, 95],
    capital: [100, 10_000_000],
    sizePercent: [1, 100],
    fee: [0, 1000],
    slippageBps: [0, 100],
  };
  for (const [key, [low, high]] of Object.entries(ranges)) {
    const value = config[key as keyof PythonSettings];
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < low ||
      value > high
    )
      throw Error("Strategy parameters are outside the permitted range.");
  }
  if (
    !["shortPeriod", "longPeriod", "rsiPeriod"].every((key) =>
      Number.isInteger(config[key as keyof PythonSettings]),
    ) ||
    config.longPeriod <= config.shortPeriod ||
    ["capital", "fee"].some((key) => {
      const value = config[key as "capital" | "fee"];
      return Math.abs(Math.round(value * 100) / 100 - value) > 1e-8;
    })
  )
    throw Error("Check the indicator periods and currency precision.");
  for (const date of [config.start, config.end])
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      throw Error("Choose valid historical test dates.");
  if (config.start > config.end)
    throw Error("Start date must precede end date.");
  return input;
}
