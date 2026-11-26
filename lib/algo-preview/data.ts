import type { Candle, Symbol } from "./types";
export const SYMBOLS: Record<
  Symbol,
  {
    name: string;
    description: string;
    seed: number;
    price: number;
    amplitude: number;
  }
> = {
  AAPL: {
    name: "Apple",
    description: "Measured trends · reversals · consolidation",
    seed: 41,
    price: 180,
    amplitude: 0.006,
  },
  TSLA: {
    name: "Tesla",
    description: "Higher volatility · wider swings",
    seed: 97,
    price: 240,
    amplitude: 0.012,
  },
  NVDA: {
    name: "NVIDIA",
    description: "Momentum cycles · trend changes",
    seed: 173,
    price: 120,
    amplitude: 0.009,
  },
};
// Synthetic business-day fixtures, not historical prices. Fixed LCG seed; no network or Math.random.
export function syntheticCandles(symbol: Symbol): Candle[] {
  const definition = SYMBOLS[symbol];
  let seed = definition.seed,
    price = definition.price;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const round = (n: number) => Math.round(n * 10000) / 10000;
  const date = new Date("2025-01-02T00:00:00Z"),
    data: Candle[] = [];
  while (data.length < 320) {
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) {
      const i = data.length;
      const drift = i < 80 ? 0.0012 : i < 160 ? -0.001 : i < 240 ? 0 : 0.0008;
      const open = price * (1 + (random() - 0.5) * 0.003),
        close = Math.max(
          1,
          open *
            (1 +
              drift +
              Math.sin(i / 8) * definition.amplitude +
              (random() - 0.5) * 0.006),
        );
      const high = Math.max(open, close) * (1 + 0.001 + random() * 0.005),
        low = Math.min(open, close) * (1 - 0.001 - random() * 0.005);
      data.push({
        time: date.toISOString().slice(0, 10),
        open: round(open),
        high: round(high),
        low: round(low),
        close: round(close),
        volume: Math.floor(700000 + random() * 4000000),
      });
      price = close;
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return data;
}
