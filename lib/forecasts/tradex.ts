import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import type { Forecast, ForecastDirection, ForecastProvider } from "./types";

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));
const roundPrice = (value: number) => Math.round(value * 100) / 100;
const normalized = (value: number | null, scale: number) =>
  value === null ? null : clamp(value / scale, -1, 1);

type Driver = { label: string; value: number | null; weight: number };

function forecastRange(
  snapshot: TechnicalSnapshot,
  composite: number,
  sessions: number,
  direction: ForecastDirection,
) {
  const momentum5 = snapshot.momentum5 ?? 0;
  const momentum20 = snapshot.momentum20 ?? 0;
  const priceVsAverage = snapshot.priceVsSma20 ?? 0;
  const dailyDrift = clamp(
    (momentum5 / 5) * 0.45 +
      (momentum20 / 20) * 0.35 +
      (priceVsAverage / 20) * 0.2,
    -2.5,
    2.5,
  );
  const atr = snapshot.atr14 ?? snapshot.currentPrice * 0.015;
  const volatilityMove =
    snapshot.historicalVolatility === null
      ? 0
      : snapshot.currentPrice *
        (snapshot.historicalVolatility / 100) *
        Math.sqrt(sessions / 252);
  const expectedMove = Math.max(
    atr * Math.sqrt(sessions),
    volatilityMove,
    snapshot.currentPrice * 0.01 * Math.sqrt(sessions / 5),
  );
  let target =
    snapshot.currentPrice * (1 + (dailyDrift * sessions) / 100) +
    composite * atr * Math.sqrt(sessions) * 0.35;
  const level =
    direction === "bullish"
      ? snapshot.resistance
      : direction === "bearish"
        ? snapshot.support
        : snapshot.classicPivot;
  if (level !== null && Math.abs(level / snapshot.currentPrice - 1) <= 0.25)
    target = target * 0.8 + level * 0.2;
  const low = Math.max(0.01, target - expectedMove * 1.1);
  const high = Math.max(target, target + expectedMove * 1.1);
  return {
    target: roundPrice(target),
    low: roundPrice(Math.min(low, target)),
    high: roundPrice(high),
  };
}

export function createTradexForecast(snapshot: TechnicalSnapshot): Forecast {
  const drivers: Driver[] = [
    {
      label: "5-session momentum",
      value: normalized(snapshot.momentum5, 8),
      weight: 0.15,
    },
    {
      label: "20-session momentum",
      value: normalized(snapshot.momentum20, 18),
      weight: 0.2,
    },
    {
      label: "Price versus 20-day SMA",
      value: normalized(snapshot.priceVsSma20, 10),
      weight: 0.15,
    },
    {
      label: "20-day versus 60-day SMA",
      value: normalized(snapshot.sma20VsSma60, 12),
      weight: 0.15,
    },
    {
      label: "RSI position",
      value:
        snapshot.rsi14 === null
          ? null
          : clamp((snapshot.rsi14 - 50) / 25, -1, 1),
      weight: 0.1,
    },
    {
      label: "Trend classification",
      value:
        snapshot.trend === "bullish"
          ? 1
          : snapshot.trend === "bearish"
            ? -1
            : 0,
      weight: 0.15,
    },
    {
      label: "Price versus classic pivot",
      value:
        snapshot.classicPivot === null
          ? null
          : clamp(
              (snapshot.currentPrice / snapshot.classicPivot - 1) / 0.04,
              -1,
              1,
            ),
      weight: 0.1,
    },
  ];
  const available = drivers.filter(
    (driver): driver is Driver & { value: number } => driver.value !== null,
  );
  const availableWeight = available.reduce(
    (sum, driver) => sum + driver.weight,
    0,
  );
  const composite = availableWeight
    ? available.reduce((sum, driver) => sum + driver.value * driver.weight, 0) /
      availableWeight
    : 0;
  const score = Math.round(clamp(50 + composite * 45, 0, 100));
  const direction: ForecastDirection =
    score >= 59 ? "bullish" : score <= 41 ? "bearish" : "neutral";
  const sign = direction === "bullish" ? 1 : direction === "bearish" ? -1 : 0;
  const agreement = availableWeight
    ? available.reduce(
        (sum, driver) =>
          sum +
          (sign === 0
            ? Math.max(0, 1 - Math.abs(driver.value))
            : Math.sign(driver.value) === sign
              ? 1
              : 0) *
            driver.weight,
        0,
      ) / availableWeight
    : 0;
  const completeness = availableWeight;
  const volatilityPenalty = clamp(
    ((snapshot.historicalVolatility ?? 35) - 20) * 0.25,
    0,
    15,
  );
  const confidence = Math.round(
    clamp(
      38 +
        Math.abs(composite) * 28 +
        agreement * 24 +
        completeness * 10 -
        volatilityPenalty,
      0,
      100,
    ),
  );
  const momentumDescription =
    snapshot.momentum20 === null
      ? "Twenty-session momentum is unavailable."
      : `Twenty-session momentum is ${snapshot.momentum20 >= 0 ? "+" : ""}${snapshot.momentum20.toFixed(1)}%.`;
  const averageDescription =
    snapshot.priceVsSma20 === null
      ? "The 20-day moving-average comparison is unavailable."
      : `Price is ${Math.abs(snapshot.priceVsSma20).toFixed(1)}% ${snapshot.priceVsSma20 >= 0 ? "above" : "below"} the 20-day SMA.`;
  const levelDescription =
    direction === "bullish" && snapshot.resistance !== null
      ? `Nearest derived resistance is ${snapshot.resistance.toFixed(2)} ${snapshot.currency}.`
      : direction === "bearish" && snapshot.support !== null
        ? `Nearest derived support is ${snapshot.support.toFixed(2)} ${snapshot.currency}.`
        : `The recent trend is classified as ${snapshot.trend}.`;
  const risks = [
    snapshot.historicalVolatility === null
      ? "Volatility history is incomplete, so range estimates carry extra uncertainty."
      : `Annualized 20-session historical volatility is ${snapshot.historicalVolatility.toFixed(1)}%.`,
    snapshot.resistance !== null &&
    snapshot.resistance <= snapshot.currentPrice * 1.03
      ? "Price is close to derived resistance, which can limit near-term upside."
      : snapshot.support !== null &&
          snapshot.support >= snapshot.currentPrice * 0.97
        ? "Price is close to derived support; a break below it would weaken the setup."
        : "Unexpected company or macroeconomic events are not included in the deterministic model.",
    "Targets are model ranges derived from price history, not guaranteed future prices.",
  ];

  return {
    provider: "tradex",
    model: "Tradex deterministic v2",
    direction,
    score,
    confidence,
    currentPrice: snapshot.currentPrice,
    sevenDay: forecastRange(snapshot, composite, 5, direction),
    thirtyDay: forecastRange(snapshot, composite, 21, direction),
    summary:
      "Tradex's deterministic technical factors currently indicate a " +
      direction +
      " setup.",
    bullFactors: [momentumDescription, averageDescription],
    bearFactors: [levelDescription],
    reasons: [momentumDescription, averageDescription, levelDescription],
    risks,
    sources: [],
    generatedAt: snapshot.marketDataTimestamp,
    marketDataTimestamp: snapshot.marketDataTimestamp,
    researchPerformed: false,
  };
}

export const tradexForecastProvider: ForecastProvider = {
  id: "tradex",
  label: "Tradex",
  configured: () => true,
  async forecast(snapshot) {
    return {
      provider: "tradex",
      status: "available",
      forecast: createTradexForecast(snapshot),
    };
  },
};
