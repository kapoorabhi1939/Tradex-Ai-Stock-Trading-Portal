import { syntheticCandles } from "../algo-preview/data";
import { closingForecast } from "./baseline";
import { quantitativeReviews } from "./agents";
import { INDEXES, type IndexInput } from "./contracts";
import { sessionsBetween } from "./calendar";

export function syntheticIndexForecast(input: IndexInput) {
  const bars = syntheticCandles(input.index === "NDX" ? "NVDA" : input.index === "DJI" ? "TSLA" : "AAPL");
  const sessions = sessionsBetween("2024-01-01", "2026-11-18").slice(-bars.length);
  const last = sessions.at(-1)!;
  const result = quantitativeReviews(closingForecast(input, {
    index: input.index, symbol: INDEXES[input.index].proxy, name: "SIMULATED ETF proxy · not market prices",
    type: "ETF", exchange: "Synthetic", mic: INDEXES[input.index].mic, currency: "USD",
    retrievedAt: last.close, intraday: [],
    daily: bars.map((bar, i) => ({ date: sessions[i].date, open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume })),
  }, new Date(Date.parse(last.close) + 60_000)));
  result.limitations.unshift("SYNTHETIC SIMULATION. Generated prices, not historical market observations or a current forecast. No provider requests or AI calls.");
  return result;
}
