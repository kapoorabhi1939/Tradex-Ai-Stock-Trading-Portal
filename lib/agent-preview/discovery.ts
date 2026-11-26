import { randomUUID } from "node:crypto";
import {
  scanMarket,
  analysisWindow,
  analyzeTechnical,
  scanMethodology,
} from "./stages";
import { createLiveStudy } from "./live-pipeline";
import { validateSeries } from "./contracts";
import { interruption, researchFailure } from "./local-checkpoint";
import { liveIndicators } from "./live-indicators";
import { emptyUsage } from "./providers";
import type {
  DiscoveryEvent,
  DiscoveryResult,
  DiscoveryRow,
} from "./discovery-contracts";
import type { EvidenceItem, LiveInput, LiveTrace } from "./live-contracts";
import { parseFinding } from "./live-contracts";
import type { LiveSeries } from "./live-market";
import { evidenceInstructions, type LiveModel } from "./live-model";
import type { createSecResearch } from "./sec";
import type { LiveSymbol } from "./universe";

export type DiscoverySnapshot = {
  result: DiscoveryResult;
  histories: [LiveSymbol, LiveSeries][];
  screened: boolean;
  providerLimited: boolean;
};

type Dependencies = {
  universe: LiveSymbol[];
  creditLimit: number;
  researchLimit?: number;
  onCheckpoint?: (snapshot: DiscoverySnapshot) => void;
  market: (
    input: LiveInput,
    signal: AbortSignal,
    beforeCredit: () => void,
  ) => Promise<LiveSeries>;
  model: LiveModel;
  sec: ReturnType<typeof createSecResearch>;
};

export function commonCutoff(series: LiveSeries[]) {
  if (!series.length) return null;
  const dates = series[0].bars.map((bar) => bar.date);
  const dateSets = series
    .slice(1)
    .map((history) => new Set(history.bars.map((bar) => bar.date)));
  const common = dates.filter((date) => dateSets.every((set) => set.has(date)));
  if (common.length < 80) return null;
  return common[Math.max(60, Math.floor(common.length * 0.7)) - 1];
}

export async function discover(
  input: LiveInput,
  deps: Dependencies,
  signal: AbortSignal,
  emit: (event: DiscoveryEvent) => void,
  checkpoint?: DiscoverySnapshot,
): Promise<DiscoveryResult> {
  const researchLimit = deps.researchLimit ?? 2;
  let marketCredits = checkpoint?.result.marketCredits ?? 0;
  let providerLimited = checkpoint?.providerLimited ?? false;
  let screened = checkpoint?.screened ?? false;
  const rows: DiscoveryRow[] = checkpoint
    ? structuredClone(checkpoint.result.rows)
    : deps.universe.map((symbol) => ({
        symbol,
        status: "unscanned",
        reason: "Waiting for market history.",
      }));
  const histories = new Map<LiveSymbol, LiveSeries>(checkpoint?.histories);
  const result: DiscoveryResult = checkpoint
    ? structuredClone(checkpoint.result)
    : {
        cutoff: null,
        methodology:
          scanMethodology.replace(
            /First 70% of each daily series \(minimum 60 bars\)/,
            "Common cutoff at 70% of shared trading dates",
          ) +
          " Eligible candidates also require at least 20 later bars, complete coverage, annualized volatility at or below 65%, and exploration drawdown at or below 45%.",
        rows,
        finalists: [],
        reports: [],
        evidence: [],
        marketCredits,
        usage: emptyUsage(),
        status: "partial",
        screening: "in-progress",
      };
  result.rows = rows;

  function save() {
    result.marketCredits = marketCredits;
    result.usage = emptyUsage();
    for (const usage of [
      ...result.reports.map((report) => report.usage),
      ...(result.comparisonAttempts ?? []).map((trace) => trace.usage),
      ...(result.comparisonTrace ? [result.comparisonTrace.usage] : []),
    ]) {
      result.usage.calls += usage.calls;
      result.usage.inputTokens += usage.inputTokens;
      result.usage.outputTokens += usage.outputTokens;
      result.usage.estimatedUsd += usage.estimatedUsd;
    }
    deps.onCheckpoint?.({
      result,
      histories: [...histories],
      screened,
      providerLimited,
    });
  }

  const progress = (message: string, shortlist?: LiveSymbol[]) =>
    emit({
      type: "discovery-progress",
      message,
      rows: structuredClone(rows),
      shortlist,
    });
  const select = (symbol: LiveSymbol): LiveInput => ({
    ...input,
    symbol,
    config: { ...input.config, symbol },
  });

  save();
  for (const row of screened ? [] : rows) {
    signal.throwIfAborted();
    if (
      histories.has(row.symbol) ||
      row.reason !== "Waiting for market history."
    )
      continue;
    if (providerLimited) {
      row.reason = "Provider credit limit reached.";
      continue;
    }
    if (marketCredits >= deps.creditLimit) {
      row.reason = "Local discovery credit limit reached.";
      continue;
    }
    progress("Validating " + row.symbol + " daily history…");
    let sent = false;
    let checkpointError: unknown;
    try {
      const history = await deps.market(select(row.symbol), signal, () => {
        marketCredits++;
        sent = true;
        try {
          save();
        } catch (error) {
          checkpointError = error;
          throw error;
        }
      });
      if (checkpointError) throw checkpointError;
      validateSeries(history, row.symbol, input.end, "twelve-data");
      if (history.adjustment !== "splits" || !history.retrievedAt)
        throw Error("Unexpected market provenance.");
      row.latest = history.source.date;
      row.retrievedAt = history.retrievedAt;
      if (history.stale)
        Object.assign(row, {
          status: "excluded",
          reason: "Stale or incomplete market history.",
        });
      else histories.set(row.symbol, history);
    } catch (error) {
      if (checkpointError) throw checkpointError;
      signal.throwIfAborted();
      if (
        error instanceof Error &&
        error.message.startsWith("Local research checkpoint")
      )
        throw error;
      const limited =
        error instanceof Error && /busy|rate limit/i.test(error.message);
      providerLimited = limited;
      Object.assign(row, {
        status: limited && !sent ? "unscanned" : "excluded",
        reason: limited
          ? "Twelve Data credit limit reached."
          : "Daily history unavailable or invalid.",
      });
    }
    save();
    const processed = rows.filter(
      (row) => histories.has(row.symbol) || row.status === "excluded",
    ).length;
    progress(
      `Scanning market · ${processed} of ${rows.length} stocks processed`,
    );
  }

  const cutoff = result.cutoff ?? commonCutoff([...histories.values()]);
  result.cutoff = cutoff;
  result.screening = providerLimited
    ? "provider-cap"
    : rows.some((row) => row.reason === "Daily history unavailable or invalid.")
      ? "provider-failure"
      : rows.some(
            (row) => row.reason === "Local discovery credit limit reached.",
          )
        ? "local-cap"
        : "complete";
  if (!cutoff) {
    for (const row of rows)
      if (histories.has(row.symbol))
        Object.assign(row, {
          status: "excluded",
          reason: "Insufficient overlapping trading dates.",
        });
    result.status =
      result.screening === "provider-cap" ||
      result.screening === "provider-failure"
        ? "partial"
        : "no-candidates";
    screened = true;
    save();
    return result;
  }

  const ranked: DiscoveryRow[] = screened
    ? rows.filter((row) => row.rank).sort((a, b) => a.rank! - b.rank!)
    : [];
  for (const row of screened ? [] : rows) {
    const history = histories.get(row.symbol);
    if (!history) continue;
    history.explorationCutoff = cutoff;
    const bars = analysisWindow(history);
    const scan = scanMarket([history], input, []);
    const candidate = scan.candidates[0];
    const technical = await analyzeTechnical(history, null, signal);
    const indicators = liveIndicators(
      bars.map((bar) => bar.close),
      bars.map((bar) => bar.volume),
    );
    let peak = 0,
      drawdown = 0;
    for (const bar of bars) {
      peak = Math.max(peak, bar.close);
      drawdown = Math.max(drawdown, (1 - bar.close / peak) * 100);
    }
    Object.assign(row, {
      candidate,
      trend: technical.trend,
      rsi: indicators.rsi14,
      macd: indicators.macd,
      drawdown,
    });
    if (
      !candidate ||
      history.bars.length - bars.length < 20 ||
      candidate.volatility > 65 ||
      drawdown > 45
    ) {
      Object.assign(row, {
        status: "excluded",
        reason: scan.excluded[0]?.reason ?? "Risk or holdout coverage rule.",
      });
      continue;
    }
    ranked.push(row);
  }
  ranked.sort(
    (a, b) =>
      b.candidate!.score - a.candidate!.score ||
      a.symbol.localeCompare(b.symbol),
  );
  for (const [index, row] of ranked.entries()) {
    row.rank = index + 1;
    row.status = "eligible";
    row.reason =
      index < researchLimit
        ? "Advanced on screening rank."
        : index === 2
          ? "Finalist; two-candidate research cap."
          : "Eligible below finalist cutoff.";
  }
  result.finalists = ranked.slice(0, 3).map((row) => row.symbol);
  const shortlist = ranked.slice(0, researchLimit).map((row) => row.symbol);
  result.expectedResearch = shortlist.length;
  screened = true;
  save();
  progress("Screen ranked. Researching the shortlisted candidates.", shortlist);
  if (!ranked.length || !researchLimit) {
    result.status =
      !ranked.length &&
      !["provider-cap", "provider-failure"].includes(result.screening)
        ? "no-candidates"
        : "partial";
    save();
    return result;
  }

  for (const row of ranked.slice(0, researchLimit)) {
    signal.throwIfAborted();
    progress("Researching " + row.symbol + "…");
    const index = result.reports.findIndex(
      (report) => report.input.symbol === row.symbol,
    );
    const saved = result.reports[index];
    const history =
      histories.get(row.symbol) ??
      (saved?.report?.series as LiveSeries | undefined);
    if (!history) continue;
    histories.set(row.symbol, history);
    if (
      saved &&
      (!saved.retryStage ||
        saved.traces.filter((trace) => trace.stage === saved.retryStage)
          .length >= 3)
    )
      continue;
    const saveCandidate = (report: typeof saved) => {
      const at = result.reports.findIndex(
        (value) => value.input.symbol === row.symbol,
      );
      if (at < 0) result.reports.push(report);
      else result.reports[at] = report;
      save();
    };
    const study = createLiveStudy(
      select(row.symbol),
      {
        ...deps,
        screening: {
          rank: row.rank!,
          total: ranked.length,
          methodology: result.methodology,
        },
        market: async () => history,
        onCheckpoint: saveCandidate,
      },
      saved,
    );
    const report = await study.execute(
      signal,
      (event) => {
        if (event.type === "trace")
          emit({
            type: "discovery-trace",
            symbol: row.symbol,
            trace: event.trace,
            evidence: event.evidence,
          });
      },
      saved?.retryStage,
    );
    if (
      report.traces
        .slice(-1)
        .some((trace) =>
          /budget exhausted|credits unavailable|credential or model/i.test(
            trace.error ?? "",
          ),
        )
    )
      break;
  }

  const evidence: EvidenceItem[] = [];
  for (const report of result.reports) {
    const symbol = report.input.symbol;
    const source = histories.get(symbol)!.source;
    const ranking = ranked.find((row) => row.symbol === symbol)!;
    evidence.push({
      id: `rank-${symbol.toLowerCase()}`,
      origin: "calculation",
      sources: [source],
      text: `${symbol} ranked ${ranking.rank} with score ${ranking.candidate!.score}. Cutoff ${cutoff}. ${report.status} research. Technical assessment: ${report.findings.technical?.assessment ?? "unavailable"}; Company: ${report.findings.research?.assessment ?? "unavailable"}; Risk: ${report.findings.risk?.assessment ?? "unavailable"}; Director: ${report.findings.coordinator?.assessment ?? "unavailable"}. Interpretations, not independent facts.`,
    });
    const ids = new Set([
      "backtest-explore",
      "backtest-holdout",
      ...(report.findings.risk?.evidenceIds ?? []),
      ...(report.findings.research?.evidenceIds ?? []),
    ]);
    for (const item of report.evidence
      .filter((row) => ids.has(row.id))
      .slice(0, 6)) {
      evidence.push({ ...item, id: symbol.toLowerCase() + "-" + item.id });
    }
  }
  result.evidence = evidence;
  const allComplete =
    result.reports.length === Math.min(researchLimit, ranked.length) &&
    result.reports.every((report) => report.status === "complete");
  result.status =
    allComplete &&
    (result.reports.length < 2 || result.comparison) &&
    result.screening !== "provider-failure" &&
    result.screening !== "provider-cap"
      ? "complete"
      : "partial";
  save();

  if (
    allComplete &&
    result.reports.length === 2 &&
    !result.comparison &&
    (result.comparisonTrace?.attempt ?? 0) < 2
  ) {
    const prior = result.comparisonTrace;
    if (prior) {
      if (prior.status === "running") {
        prior.status = "interrupted";
        prior.endedAt = new Date().toISOString();
        prior.error = "Execution stopped before comparison was saved.";
      }
      result.comparisonAttempts = [...(result.comparisonAttempts ?? []), prior];
    }
    const instruction =
      "You are the comparative Research Coordinator. Compare both candidates' verified facts, deterministic ranks and locked backtests. Preserve rank, uncertainty and risk restrictions. Cite evidence from both tickers and select a balanced overall assessment.";
    const context = JSON.stringify({
      cutoff,
      ranks: result.finalists,
      rule: "Rank is determined exclusively by TradeX scoring.",
    });
    const trace: LiveTrace = {
      runId: randomUUID(),
      stage: "coordinator",
      attempt: (prior?.attempt ?? 0) + 1,
      status: "running",
      startedAt: new Date().toISOString(),
      endedAt: null,
      model: deps.model.name,
      tools: [],
      responseIds: [],
      providerModels: [],
      usage: emptyUsage(),
      input: {
        symbol: result.reports.map((report) => report.input.symbol).join(", "),
        instructions: instruction + " " + evidenceInstructions,
        context,
        cutoff,
        tools: ["compare_verified_candidates"],
      },
    };
    result.comparisonTrace = trace;
    const publish = (items?: EvidenceItem[]) =>
      emit({
        type: "discovery-trace",
        symbol: "comparison",
        trace: structuredClone(trace),
        evidence: items,
      });
    save();
    publish();
    try {
      signal.throwIfAborted();
      const balanced = result.reports.flatMap(({ input: { symbol } }) => {
        const prefix = symbol.toLowerCase();
        return [
          "rank-" + prefix,
          prefix + "-sec-income",
          prefix + "-risk-rules",
          prefix + "-backtest-holdout",
        ].flatMap((id) => evidence.find((item) => item.id === id) ?? []);
      });
      const cited = new Set<string>();
      const output = await deps.model.run(
        {
          stage: "coordinator",
          symbol: trace.input!.symbol,
          instruction,
          context,
          tools: {
            compare_verified_candidates: {
              description:
                "Read both candidates' evidence, rankings and historical simulations.",
              invoke: () => balanced,
            },
          },
          onTool(log, items) {
            trace.tools.push(log);
            for (const item of items) cited.add(item.id);
            save();
            publish(items);
          },
        },
        trace,
        signal,
      );
      const finding = parseFinding(output, cited);
      if (
        !result.reports.every(({ input: { symbol } }) =>
          finding.evidenceIds.some(
            (id) =>
              id.startsWith(symbol.toLowerCase() + "-") ||
              id === "rank-" + symbol.toLowerCase(),
          ),
        )
      )
        throw Error("Comparison omitted a candidate.");
      signal.throwIfAborted();
      result.comparison = finding;
      trace.status = "completed";
      if (
        result.screening !== "provider-cap" &&
        result.screening !== "provider-failure"
      )
        result.status = "complete";
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("Local research checkpoint")
      )
        throw error;
      trace.status = signal.aborted ? "interrupted" : "failed";
      trace.error = signal.aborted
        ? interruption(signal)
        : researchFailure(error);
      result.status = "partial";
    }
    trace.endedAt = new Date().toISOString();
    save();
    publish();
  }

  save();
  return result;
}
