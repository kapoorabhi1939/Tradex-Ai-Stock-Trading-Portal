import type { Candle, Config, Signal } from "./types";
function periodGuard(period: number) {
  if (!Number.isInteger(period) || period < 2)
    throw Error("Indicator period must be an integer of at least 2.");
}
export function sma(values: number[], period: number): (number | null)[] {
  periodGuard(period);
  let sum = 0;
  return values.map((v, i) => {
    sum += v;
    if (i >= period) sum -= values[i - period];
    return i >= period - 1 ? sum / period : null;
  });
}
export function ema(values: number[], period: number): (number | null)[] {
  periodGuard(period);
  const alpha = 2 / (period + 1);
  let sum = 0,
    previous: number | null = null;
  return values.map((v, i) => {
    if (i < period) {
      sum += v;
      if (i === period - 1) previous = sum / period;
    } else previous = v * alpha + previous! * (1 - alpha);
    return previous;
  });
}
export function averages(candles: Candle[], config: Config) {
  const calculate = config.strategy === "ema" ? ema : sma,
    values = candles.map((c) => c.close);
  return {
    fast: calculate(values, config.shortPeriod),
    slow: calculate(values, config.longPeriod),
  };
}
export function crossoverAt(
  candles: Candle[],
  config: Config,
  index: number,
): Signal | null {
  if (index < config.longPeriod || index >= candles.length) return null;
  // Prefix only: future candles cannot influence the indicator or signal.
  const { fast, slow } = averages(candles.slice(0, index + 1), config),
    pf = fast[index - 1],
    ps = slow[index - 1],
    f = fast[index],
    s = slow[index];
  if (pf === null || ps === null || f === null || s === null) return null;
  const side = pf <= ps && f > s ? "BUY" : pf >= ps && f < s ? "SELL" : null;
  return side
    ? { index, time: candles[index].time, side, fast: f, slow: s }
    : null;
}
