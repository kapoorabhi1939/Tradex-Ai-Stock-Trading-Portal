export type Symbol = "AAPL" | "TSLA" | "NVDA";
export type Candle = {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};
export type Config = {
  symbol: string;
  strategy: "sma" | "ema";
  shortPeriod: number;
  longPeriod: number;
  capital: number;
  sizePercent: number;
  fee: number;
  slippageBps: number;
};
export const DEFAULT_CONFIG: Config = {
  symbol: "AAPL",
  strategy: "sma",
  shortPeriod: 10,
  longPeriod: 30,
  capital: 100000,
  sizePercent: 90,
  fee: 1,
  slippageBps: 5,
};
export type Signal = {
  index: number;
  time: string;
  side: "BUY" | "SELL";
  fast: number;
  slow: number;
};
export type Order = {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  signalIndex: number;
  signalTime: string;
  status: "queued" | "filled" | "rejected" | "canceled";
  quantity: number;
  fillIndex?: number;
  time?: string;
  price?: number;
  fee: number;
  realizedPnl?: number;
  reason?: string;
};
export type EquityPoint = { time: string; equity: number; benchmark: number };
export type Run = {
  config: Config;
  cursor: number;
  status: "Idle" | "Running" | "Paused" | "Complete";
  cash: number;
  quantity: number;
  entryPrice: number;
  entryCost: number;
  realized: number;
  fees: number;
  orders: Order[];
  signals: Signal[];
  equity: EquityPoint[];
  benchmarkQuantity: number;
  benchmarkCash: number;
};
