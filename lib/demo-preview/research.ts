import { momentum, type TechnicalSnapshot } from "../technical-analysis";
import { createTradexForecast } from "../forecasts/tradex";
import type { ForecastResult } from "../forecasts/types";
import type { PreviewMover } from "./model";
export function demoResearch(mover: PreviewMover) {
  const previous = mover.history.at(-2) ?? null;
  // Only the existing seven sample closes are known. Never invent missing OHLC,
  // volume, RSI, long moving averages, or external provider responses.
  const snapshot: TechnicalSnapshot = {
    symbol: mover.symbol,
    companyName: mover.company,
    currency: "USD",
    exchange: "SIMULATED",
    marketOpen: null,
    marketDataTimestamp: "2026-10-09T20:00:00Z",
    currentPrice: mover.price,
    previousClose: previous,
    dailyChange: previous === null ? null : mover.price - previous,
    dailyPercentChange: mover.change,
    open: null,
    high: null,
    low: null,
    volume: null,
    averageVolume: null,
    relativeVolume: null,
    momentum5: momentum(mover.history, 5),
    momentum20: null,
    sma20: null,
    sma50: null,
    sma60: null,
    priceVsSma20: null,
    sma20VsSma60: null,
    rsi14: null,
    atr14: null,
    historicalVolatility: null,
    high20: null,
    low20: null,
    high52Week: null,
    low52Week: null,
    classicPivot: null,
    r1: null,
    r2: null,
    s1: null,
    s2: null,
    support: null,
    resistance: null,
    trend: "neutral",
    observations: mover.history.length,
  };
  const forecast = createTradexForecast(snapshot);
  forecast.model = "SIMULATED input · " + forecast.model;
  forecast.generatedAt = snapshot.marketDataTimestamp;
  forecast.summary =
    "DEMO calculation from seven simulated closes, not a live forecast. " +
    forecast.summary;
  const results: ForecastResult[] = [
    { provider: "tradex", status: "available", forecast },
    {
      provider: "openai",
      status: "not_connected",
      message:
        "ChatGPT is not connected in this isolated demo. No OpenAI request is made or forecast invented.",
    },
    {
      provider: "anthropic",
      status: "not_connected",
      message:
        "Claude is not connected in this isolated demo. No Anthropic request is made or forecast invented.",
    },
  ];
  return { snapshot, results };
}
