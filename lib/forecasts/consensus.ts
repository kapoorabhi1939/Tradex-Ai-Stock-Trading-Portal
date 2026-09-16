import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import type { Forecast, ForecastDirection } from "./types";

export type ModelAgreement = {
  availableModels: string[];
  directionCounts: Record<ForecastDirection, number>;
  label: string;
  leadingDirection: ForecastDirection | null;
  unanimous: boolean;
};

export type TradexTakeaway = {
  label:
    | "STRONG BULLISH CONSENSUS"
    | "BULLISH CONSENSUS"
    | "MIXED OUTLOOK"
    | "BEARISH CONSENSUS"
    | "STRONG BEARISH CONSENSUS"
    | "NEUTRAL OUTLOOK";
  action:
    | "WATCH"
    | "WAIT FOR SUPPORT"
    | "MOMENTUM SETUP"
    | "HOLD / MONITOR"
    | "CAUTION"
    | "HIGH VOLATILITY"
    | "MIXED SIGNALS";
  summary: string;
};

const providerLabel = (forecast: Forecast) =>
  forecast.provider === "tradex"
    ? "Tradex"
    : forecast.provider === "openai"
      ? "ChatGPT"
      : "Claude";

export function compareForecasts(forecasts: Forecast[]): ModelAgreement {
  const directionCounts = forecasts.reduce<Record<ForecastDirection, number>>(
    (counts, forecast) => {
      counts[forecast.direction]++;
      return counts;
    },
    { bullish: 0, neutral: 0, bearish: 0 },
  );
  const ranked = (
    Object.entries(directionCounts) as [ForecastDirection, number][]
  ).sort((left, right) => right[1] - left[1]);
  const [direction, count] = ranked[0] ?? [null, 0];
  const tied = ranked.length > 1 && ranked[0][1] === ranked[1][1];
  const leadingDirection = forecasts.length && !tied ? direction : null;
  const availableModels = forecasts.map(providerLabel);
  let label = "NO MODELS AVAILABLE";
  if (forecasts.length === 1) label = `${availableModels[0]} only`;
  else if (!leadingDirection) label = "MIXED OUTLOOK";
  else
    label = `${count} OF ${forecasts.length} ${leadingDirection.toUpperCase()}`;
  return {
    availableModels,
    directionCounts,
    label,
    leadingDirection,
    unanimous: forecasts.length > 1 && count === forecasts.length,
  };
}

export function createTradexTakeaway(
  forecasts: Forecast[],
  snapshot: TechnicalSnapshot,
): TradexTakeaway {
  const agreement = compareForecasts(forecasts);
  const total = forecasts.length;
  const leadingCount = agreement.leadingDirection
    ? agreement.directionCounts[agreement.leadingDirection]
    : 0;
  const strong = total >= 3 && leadingCount === total;
  let label: TradexTakeaway["label"];
  if (!agreement.leadingDirection) label = "MIXED OUTLOOK";
  else if (agreement.leadingDirection === "bullish")
    label = strong ? "STRONG BULLISH CONSENSUS" : "BULLISH CONSENSUS";
  else if (agreement.leadingDirection === "bearish")
    label = strong ? "STRONG BEARISH CONSENSUS" : "BEARISH CONSENSUS";
  else label = "NEUTRAL OUTLOOK";

  const highVolatility = (snapshot.historicalVolatility ?? 0) >= 45;
  const nearResistance =
    snapshot.resistance !== null &&
    snapshot.resistance <= snapshot.currentPrice * 1.025;
  const nearSupport =
    snapshot.support !== null &&
    snapshot.support >= snapshot.currentPrice * 0.975;
  let action: TradexTakeaway["action"];
  if (highVolatility) action = "HIGH VOLATILITY";
  else if (
    !agreement.leadingDirection ||
    agreement.leadingDirection === "neutral"
  )
    action = total > 1 ? "MIXED SIGNALS" : "HOLD / MONITOR";
  else if (agreement.leadingDirection === "bearish") action = "CAUTION";
  else if (nearResistance) action = "WATCH";
  else if (nearSupport) action = "WAIT FOR SUPPORT";
  else action = "MOMENTUM SETUP";

  const availability =
    total === 1
      ? "Only the Tradex deterministic forecast is currently available."
      : `${total} independent model forecasts are currently available.`;
  const condition =
    snapshot.trend === "bullish"
      ? "The technical trend is positive"
      : snapshot.trend === "bearish"
        ? "The technical trend is negative"
        : "The technical trend is mixed";
  const level = nearResistance
    ? ", while price is near derived resistance"
    : nearSupport
      ? ", while price is near derived support"
      : "";
  return {
    label,
    action,
    summary: `${availability} ${condition}${level}. Watch for confirmation and reassess if price breaks the identified support or resistance range.`,
  };
}
