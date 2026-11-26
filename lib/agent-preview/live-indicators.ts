import { ema } from "../algo-preview/strategy";
import {
  historicalVolatility,
  momentum,
  relativeVolume,
  rsi,
  sma,
} from "../technical-analysis";

export function liveIndicators(
  closes: number[],
  volumes: Array<number | null>,
) {
  const fast = ema(closes, 12),
    slow = ema(closes, 26);
  const macdSeries = slow.flatMap((value, i) =>
    value === null ? [] : [fast[i]! - value],
  );
  const macd = macdSeries.at(-1) ?? null;
  const signal = ema(macdSeries, 9).at(-1) ?? null;
  const volume = relativeVolume(volumes, 20);
  return {
    sma20: sma(closes, 20),
    sma50: sma(closes, 50),
    sma200: sma(closes, 200),
    ema12: fast.at(-1) ?? null,
    ema26: slow.at(-1) ?? null,
    rsi14: rsi(closes),
    macd,
    macdSignal9: signal,
    macdHistogram: macd !== null && signal !== null ? macd - signal : null,
    momentum20: momentum(closes, 20),
    volatility20: historicalVolatility(closes, 20),
    relativeVolume20: volume.relative,
    priorVolume20: volume.average,
  };
}
