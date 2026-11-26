import type { DiscoveryResult } from "./discovery-contracts";
import type { LiveReport } from "./live-contracts";
import { INSTRUMENTS } from "./universe";

export function summaryAssessment(report: LiveReport) {
  if (report.status !== "complete" || report.report?.risk.blocked)
    return "insufficient evidence";
  return report.findings.coordinator?.assessment ?? "insufficient evidence";
}

export function researchSummary(
  discovery: DiscoveryResult | null,
  study: LiveReport | null,
) {
  const reports = discovery?.reports ?? (study ? [study] : []);
  const completed = reports.filter((report) => report.status === "complete");
  const cutoff =
    discovery?.cutoff ??
    study?.report?.series.explorationCutoff ??
    study?.traces.find((trace) => trace.input)?.input?.cutoff;
  const screened = discovery
    ? discovery.rows.filter((row) => row.status !== "unscanned" && !!row.latest)
        .length
    : Number(!!study?.latest);
  const shortlisted = discovery
    ? (discovery.expectedResearch ?? Math.min(discovery.finalists.length, 2))
    : Number(!!study?.report);
  const comparison = discovery?.comparison;
  const overview = comparison
    ? `Across the candidates, the Research Coordinator found ${comparison.assessment}. The assessed uncertainty was ${comparison.uncertainty}.`
    : completed.length
      ? completed
          .map(
            (report) =>
              `${INSTRUMENTS[report.input.symbol][0]} showed ${summaryAssessment(report)}.`,
          )
          .join(" ")
      : "The available research does not yet support an overall assessment.";
  const observations = completed.flatMap((report) => {
    const symbol = report.input.symbol;
    const candidate = report.report?.candidate;
    const technical = report.findings.technical?.assessment;
    const company = report.findings.research?.assessment;
    const holdout = report.backtests.find((test) => test.id === "holdout");
    return [
      candidate &&
        `${symbol} moved ${candidate.momentum.toFixed(2)}% over the last 20 trading sessions of the screening window.`,
      technical &&
        company &&
        `${symbol} showed ${technical} in the price analysis and ${company} in the company disclosures.`,
      holdout &&
        `${symbol} returned ${holdout.returnPercent.toFixed(2)}% on the separate test period in the strategy simulation.`,
    ].filter((note): note is string => typeof note === "string");
  });
  const freshness = reports.flatMap((report) =>
    report.latest ? [report.latest.date] : [],
  );
  const screenedDates =
    discovery?.rows.flatMap((row) => (row.latest ? [row.latest] : [])) ?? [];
  if (screenedDates.length) freshness.push(...screenedDates);
  const dayRange = [...new Set(freshness)].sort();
  return {
    reports,
    completed,
    cutoff,
    screened,
    shortlisted,
    overview,
    observations:
      observations.length > 5
        ? observations.filter((_, index) => index !== 2).slice(0, 5)
        : observations,
    oldest: dayRange[0],
    newest: dayRange.at(-1),
    unscanned:
      discovery?.rows.filter((row) => row.status === "unscanned").length ?? 0,
  };
}
