import type { IndexForecast } from "./contracts";
export function validateForecast(report: IndexForecast) {
  if (report.status === "unavailable") {
    if (!report.reason)
      throw Error("Unavailable forecasts require an explanation.");
    return report;
  }
  const { estimate, observation, target, instrument, method, evaluation } =
    report;
  if (
    !estimate ||
    !observation ||
    !target ||
    !instrument ||
    !method ||
    !evaluation ||
    ![
      estimate.close,
      estimate.points,
      estimate.percent,
      estimate.lower,
      estimate.upper,
      observation.level,
      observation.ageMinutes,
      method.drift,
      method.remainingFraction,
      evaluation.forecastMaePercent,
      evaluation.naiveMaePercent,
    ].every(Number.isFinite) ||
    ![observation.timestamp, report.generatedAt, target.close].every((value) =>
      Number.isFinite(Date.parse(value)),
    ) ||
    observation.ageMinutes < 0 ||
    observation.level <= 0 ||
    estimate.lower <= 0 ||
    estimate.lower > estimate.close ||
    estimate.upper < estimate.close ||
    method.remainingFraction <= 0 ||
    method.remainingFraction > 1 ||
    evaluation.samples < 20 ||
    !Number.isInteger(evaluation.samples) ||
    Date.parse(observation.timestamp) > Date.parse(report.generatedAt) ||
    Date.parse(target.close) <= Date.parse(report.generatedAt) ||
    Math.abs(estimate.points - (estimate.close - observation.level)) > 1e-7 ||
    Math.abs(estimate.percent - (estimate.points / observation.level) * 100) >
      1e-7 ||
    (report.mode === "proxy" && instrument.type !== "ETF")
  )
    throw Error("The calculated closing forecast failed validation.");
  return report;
}
