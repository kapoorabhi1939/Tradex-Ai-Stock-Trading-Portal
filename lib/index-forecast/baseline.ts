import { liveIndicators } from "../agent-preview/live-indicators";
import { validateForecast } from "./validate";
import {
  INDEXES,
  type IndexForecast,
  type IndexInput,
  type InstrumentSnapshot,
} from "./contracts";
import {
  nyTime,
  previousSession,
  sessionOn,
  targetSession,
  sessionsBetween,
} from "./calendar";

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
const quantile = (values: number[], probability: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * probability;
  const low = Math.floor(position);
  return (
    sorted[low] + (sorted[Math.ceil(position)] - sorted[low]) * (position - low)
  );
};
function drift(returns: number[]) {
  const average = mean(returns);
  const sigma = Math.sqrt(mean(returns.map((value) => (value - average) ** 2)));
  return Math.max(-2 * sigma, Math.min(2 * sigma, average * 0.25));
}
export function closingForecast(
  input: IndexInput,
  snapshot: InstrumentSnapshot,
  now = new Date(),
): IndexForecast {
  if (
    snapshot.index !== input.index ||
    snapshot.type !== "ETF" ||
    input.mode !== "proxy" ||
    snapshot.symbol !== INDEXES[input.index].proxy
  )
    throw Error(
      "Forecast instrument identity does not match the requested mode.",
    );
  const target = targetSession(now);
  const previous = previousSession(target);
  const historical = snapshot.daily.filter((bar) => {
    const session = sessionOn(bar.date);
    return (
      session &&
      Date.parse(session.close) <= now.getTime() &&
      bar.date < target.date
    );
  });
  if (
    historical.length < 85 ||
    historical.at(-1)?.date !== previous.date ||
    historical.length !==
      sessionsBetween(historical[0].date, previous.date).length
  )
    throw Error(
      "Insufficient or stale completed daily history for the target session.",
    );
  const returns = historical
    .slice(1)
    .map((bar, index) => Math.log(bar.close / historical[index].close));
  const currentDrift = drift(returns.slice(-60));
  const residuals: number[] = [];
  const naiveErrors: number[] = [];
  const modelErrors: number[] = [];
  for (let index = 60; index < returns.length; index++) {
    const prediction = drift(returns.slice(index - 60, index));
    residuals.push(returns[index] - prediction);
    modelErrors.push(
      Math.abs(Math.exp(prediction) / Math.exp(returns[index]) - 1) * 100,
    );
    naiveErrors.push(Math.abs(Math.exp(-returns[index]) - 1) * 100);
  }
  let observation: NonNullable<IndexForecast["observation"]> = {
    level: historical.at(-1)!.close,
    timestamp: previous.close,
    ageMinutes: (now.getTime() - Date.parse(previous.close)) / 60000,
    kind: "completed daily close" as const,
  };
  let fraction = 1;
  const during = now.getTime() >= Date.parse(target.open);
  let intradayObservation: IndexForecast["observation"];
  if (during) {
    const bars = snapshot.intraday.filter(
      (bar) =>
        Date.parse(bar.date) >= Date.parse(target.open) &&
        Date.parse(bar.date) + 300000 <=
          Math.min(now.getTime(), Date.parse(target.close)),
    );
    const last = bars.at(-1);
    if (!last)
      throw Error(
        "Missing completed intraday data for the current trading session.",
      );
    const stamp = new Date(Date.parse(last.date) + 300000).toISOString();
    const age = (now.getTime() - Date.parse(stamp)) / 60000;
    if (age > 20)
      throw Error(
        "Intraday observations are over 20 minutes old. A current-session closing estimate is unavailable.",
      );
    intradayObservation = {
      level: last.close,
      timestamp: stamp,
      ageMinutes: age,
      kind: "completed 5-minute candle",
    };
    fraction =
      (Date.parse(target.close) - Date.parse(stamp)) /
      (Date.parse(target.close) - Date.parse(target.open));
  }
  observation = intradayObservation ?? observation;
  const predicted = observation.level * Math.exp(currentDrift * fraction);
  const lower =
    observation.level *
    Math.exp(
      currentDrift * fraction + quantile(residuals, 0.1) * Math.sqrt(fraction),
    );
  const upper =
    observation.level *
    Math.exp(
      currentDrift * fraction + quantile(residuals, 0.9) * Math.sqrt(fraction),
    );
  const change = predicted - observation.level;
  const indicators = liveIndicators(
    historical.map((bar) => bar.close),
    historical.map((bar) => bar.volume),
  );
  const { daily: _daily, intraday: _intraday, ...instrument } = snapshot;
  void _daily;
  void _intraday;
  return validateForecast({
    status: "available",
    index: input.index,
    mode: input.mode,
    source: input.source,
    generatedAt: now.toISOString(),
    generatedNewYork: nyTime(now),
    target,
    instrument,
    observation,
    estimate: {
      close: predicted,
      points: change,
      percent: (change / observation.level) * 100,
      direction:
        Math.abs(change / observation.level) < 0.00001
          ? "flat"
          : change > 0
            ? "up"
            : "down",
      lower: Math.min(lower, predicted),
      upper: Math.max(upper, predicted),
    },
    method: {
      name: "Shrunk historical log-return drift",
      formula:
        "P(close) = last observed price × exp(0.25 × mean(last 60 daily log returns) × fraction of session remaining); drift bounded to ±2 historical standard deviations.",
      drift: currentDrift,
      remainingFraction: fraction,
      samples: residuals.length,
      interval:
        "10th–90th percentile of rolling out-of-sample daily residuals. Intraday bounds scale by square root of the remaining session fraction. Bounds also include the point estimate when residual quantiles lie on one side. Coverage has not been validated intraday.",
    },
    indicators,
    evaluation: {
      samples: modelErrors.length,
      from: historical[61].date,
      through: historical.at(-1)!.date,
      forecastMaePercent: mean(modelErrors),
      naiveMaePercent: mean(naiveErrors),
    },
    agents: [],
    traces: [],
    limitations: [
      "Experimental research estimate. No guaranteed price or calibrated confidence percentage.",
      "ETF proxy estimate is in USD per share. It cannot be converted into a numerical index level by this model.",
      "The current account’s feed latency is not independently certified. Observation timestamps and age are shown.",
      "Daily drift and historical residuals assume a stable return distribution; jumps, market news and intraday seasonality can invalidate it.",
      "No current-news feed, breadth feed or constituent-level analysis was retrieved.",
      "The calendar follows scheduled XNYS sessions through 2028; unscheduled closures require a calendar update.",
    ],
  });
}
