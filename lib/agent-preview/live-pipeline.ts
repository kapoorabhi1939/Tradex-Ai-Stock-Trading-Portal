import { randomUUID } from "node:crypto";
import { emptyUsage } from "./providers";
import {
  validateSeries,
  validSource,
  type Research,
  type Series,
  type Usage,
} from "./contracts";
import {
  abortable,
  analysisWindow,
  analyzeTechnical,
  assessRisk,
  coordinate,
  scanMarket,
} from "./stages";
import { runLabBacktest } from "./backtest";
import { createSecResearch } from "./sec";
import { liveIndicators } from "./live-indicators";
import {
  LIVE_STAGES,
  LIVE_TIMEOUT_MS,
  parseFinding,
  type BacktestEvidence,
  type EvidenceItem,
  type LiveEvent,
  type LiveInput,
  type LiveReport,
  type LiveStage,
  type LiveTrace,
} from "./live-contracts";
import type { LiveSeries } from "./live-market";
import { interruption, researchFailure } from "./local-checkpoint";
import {
  evidenceInstructions,
  type AgentTask,
  type LiveModel,
  type LiveTool,
} from "./live-model";

type Dependencies = {
  market: (input: LiveInput, signal: AbortSignal) => Promise<LiveSeries>;
  sec: ReturnType<typeof createSecResearch>;
  model: LiveModel;
  now?: () => Date;
  screening?: { rank: number; total: number; methodology: string };
  savedSeries?: LiveSeries;
  onMarket?: (series: LiveSeries) => void;
  onCheckpoint?: (report: LiveReport) => void;
};

const instructions: Record<LiveStage, string> = {
  scanner:
    "You are the Opportunity Screener. Explain the fixed screen using price history, momentum, moving-average gap, volume and volatility. The supplied deterministic ranking and eligibility are binding. An eligible symbol can still show bearish evidence.",
  technical:
    "You are the Technical Analyst. Look for competing trend, momentum and price-level evidence. Check indicator coverage and optionally compare simulated crossover results. Treat technical levels as estimates.",
  research:
    "You are the Company Research Agent. Request both SEC submissions and financial facts, in the order you choose. Use any remaining tool call to inspect a relevant filing excerpt. Examine retrieved SEC facts and disclosures. Favor comparable financial periods and disclosed risks; mark limited coverage. SEC disclosures do not establish comprehensive news coverage.",
  risk: "You are the independent Risk Reviewer. Challenge technical and company findings, look for missing corroboration, challenge costs, concentration and holdout assumptions, and report binding risk rules. Never infer safety from backtest performance.",
  coordinator:
    "You are the Research Director. Review the verified handoffs, including the independent risk review and any backtest results. Identify where evidence conflicts and select traceable evidence for a balanced classification.",
};

function sumUsage(traces: LiveTrace[]): Usage {
  return traces.reduce(
    (total, { usage }) => ({
      calls: total.calls + usage.calls,
      inputTokens: total.inputTokens + usage.inputTokens,
      outputTokens: total.outputTokens + usage.outputTokens,
      estimatedUsd: total.estimatedUsd + usage.estimatedUsd,
    }),
    emptyUsage(),
  );
}
const availableText = (value: number | null, places = 3) =>
  value === null ? "unavailable" : value.toFixed(places);
const choice = (description: string, items: EvidenceItem[]): LiveTool => ({
  description,
  invoke: () => items,
});
const item = (
  source: Series,
  id: string,
  text: string,
  origin: EvidenceItem["origin"] = "calculation",
): EvidenceItem => ({
  id,
  text,
  origin,
  sources: [source.source],
});

export function createLiveStudy(
  input: LiveInput,
  deps: Dependencies,
  checkpoint?: LiveReport,
) {
  const runId = checkpoint?.runId ?? randomUUID();
  const now = deps.now ?? (() => new Date());
  const traces: LiveTrace[] = structuredClone(checkpoint?.traces ?? []);
  for (const trace of traces) {
    if (trace.status === "running") {
      trace.status = "interrupted";
      trace.endedAt = now().toISOString();
      trace.error = "Execution stopped before the agent result was saved.";
    }
  }
  const collected = new Map<string, EvidenceItem>(
    checkpoint?.evidence.map((row) => [row.id, row]),
  );
  const completed = new Map<LiveStage, string[]>();
  const findings: LiveReport["findings"] = { ...checkpoint?.findings };
  for (const stage of LIVE_STAGES)
    if (findings[stage]) completed.set(stage, findings[stage].evidenceIds);
  let series: LiveSeries | undefined;
  let report: LiveReport["report"] = checkpoint?.report ?? null;
  let backtests: BacktestEvidence[] = checkpoint?.backtests ?? [];
  let latest: LiveReport["latest"] = null;
  let position = checkpoint?.retryStage
    ? LIVE_STAGES.indexOf(checkpoint.retryStage)
    : 0;
  let skipped = false;
  const companyRows: EvidenceItem[] =
    checkpoint?.evidence.filter((row) => row.origin === "filing") ?? [];
  let busy = false;
  let finished = false;
  let retryStage: LiveStage | undefined = checkpoint?.retryStage;

  function snapshot(status: LiveReport["status"]): LiveReport {
    const missing = [
      "No licensed current-news feed is connected.",
      "Daily prices reflect split adjustment requested from Twelve Data; dividends are excluded from simulation.",
      ...(latest?.gaps.length
        ? [
            `${latest.gaps.length} weekday dates have no bar. This includes possible holidays; no prices were interpolated.`,
          ]
        : []),
      ...(!collected.has("sec-identity") &&
      ![...collected.keys()].some((id) => id.startsWith("sec-"))
        ? ["No SEC evidence has been retrieved."]
        : []),
      ...(!collected.has("sec-revenue") && !collected.has("sec-income")
        ? ["Comparable SEC revenue or income facts may be missing."]
        : []),
      ...(report?.technical.measurements.sma200 === null
        ? ["SMA 200 unavailable in the exploration window."]
        : []),
      ...(!backtests.length
        ? ["No validated backtest result is available."]
        : []),
    ];
    const companySources = [
      ...new Map(
        companyRows
          .flatMap((row) => row.sources)
          .map((source) => [source.id, source]),
      ).values(),
    ];
    const view = report && {
      ...report,
      research: {
        ...report.research,
        status: companyRows.length
          ? ("sourced" as const)
          : ("unavailable" as const),
        facts: companyRows.map((row) => ({
          id: row.id,
          text: row.text,
          sourceId: row.sources[0].id,
        })),
      },
      sources: [report.series.source, ...companySources],
      disagreements: [
        ...report.disagreements.filter(
          (entry) => !entry.includes("no eligible company disclosure"),
        ),
        ...(findings.technical &&
        findings.research &&
        findings.technical.assessment !== findings.research.assessment
          ? [
              "The technical and company agents returned different assessments. Review their cited evidence.",
            ]
          : []),
      ],
    };
    const result = {
      runId,
      input,
      status,
      report: view,
      findings: { ...findings },
      evidence: [...collected.values()],
      traces: structuredClone(traces),
      usage: sumUsage(traces),
      backtests,
      missing,
      latest,
      retryStage,
    };
    deps.onCheckpoint?.(result);
    return result;
  }

  function publish(
    event: (e: LiveEvent) => void,
    status: LiveReport["status"],
  ) {
    const result = snapshot(status);
    event({ type: "live-result", result });
    return result;
  }

  async function execute(
    requestSignal: AbortSignal,
    event: (e: LiveEvent) => void,
    retry?: LiveStage,
  ) {
    if (
      busy ||
      finished ||
      retry !== retryStage ||
      (retry &&
        traces.filter((t) => t.stage === retry).length >=
          (deps.screening ? 3 : 2))
    )
      throw Error("This stage is not eligible for retry.");
    busy = true;
    const signal = AbortSignal.any([
      requestSignal,
      AbortSignal.timeout(LIVE_TIMEOUT_MS),
    ]);
    try {
      event({ type: "live-run", runId });
      // Validated market history is shared by every agent and retained on stage retry.
      if (!series) {
        try {
          series =
            deps.savedSeries ??
            (checkpoint?.report?.series as LiveSeries | undefined) ??
            (await abortable(() => deps.market(input, signal), signal));
          validateSeries(series, input.symbol, input.end, "twelve-data");
          if (series.adjustment !== "splits" || !series.retrievedAt)
            throw Error("Unexpected history provenance.");
          const close = series.bars.at(-1)!;
          latest = {
            close: close.close,
            date: close.date,
            retrievedAt: series.retrievedAt,
            adjustment: series.adjustment,
            gaps: series.gaps,
          };
        } catch (error) {
          series = undefined;
          throw error;
        }
      }
      const history = series;
      deps.onMarket?.(history);
      signal.throwIfAborted();
      const bars = analysisWindow(history);
      const end = bars.at(-1)!.date;
      const indicators = liveIndicators(
        bars.map((bar) => bar.close),
        bars.map((bar) => bar.volume),
      );
      const scan = scanMarket(
        [history],
        {
          minimumMomentum: input.minimumMomentum,
          maximumVolatility: input.maximumVolatility,
        },
        [],
      );
      event({ type: "scan", scan });
      const candidate = scan.candidates[0];
      const snap = item(
        history,
        "market-history",
        `${input.symbol} split-adjusted daily bars; ${bars.length} in the exploration window from ${bars[0].date} to ${end}. Last exploration close: USD ${bars.at(-1)!.close}. Latest completed close: USD ${latest!.close} on ${latest!.date} (display only; excluded from screening when after the cutoff).`,
        "market",
      );
      const screen = item(
        history,
        "screen-score",
        candidate
          ? `Rank ${deps.screening?.rank ?? 1} of ${deps.screening?.total ?? 1}, score ${candidate.score}. Momentum ${candidate.momentum.toFixed(2)}%, SMA gap ${candidate.maGap.toFixed(2)}%, volatility ${candidate.volatility.toFixed(2)}%, relative volume ${availableText(candidate.relativeVolume)}. ${deps.screening?.methodology ?? scan.methodology}`
          : `No candidate passed the requested limits. ${scan.methodology}`,
      );
      const fresh = item(
        history,
        "market-freshness",
        `Series ends ${latest!.date}, retrieved ${latest!.retrievedAt}. ${history.stale ? "Stale or incomplete coverage." : "No extended coverage gap detected."} ${history.gaps.length} weekdays had no bar; some may be holidays.`,
        "market",
      );
      const quant = Object.entries(indicators).flatMap(([key, value]) =>
        value === null ? [] : [`${key}: ${availableText(value, 5)}`],
      );
      const sec = deps.sec(input.symbol, end, signal);
      const savedSec =
        (name: string, invoke: LiveTool["invoke"]): LiveTool["invoke"] =>
        (form, toolSignal) => {
          const prior = traces
            .flatMap((trace) => trace.tools)
            .find(
              (tool) =>
                tool.name === name &&
                tool.status === "completed" &&
                tool.arguments?.form === form &&
                tool.evidenceIds.every((id) => collected.has(id)),
            );
          return prior
            ? prior.evidenceIds.map((id) => collected.get(id)!)
            : invoke(form, toolSignal);
        };
      const tests = () =>
        backtests.map((test) =>
          item(
            history,
            "backtest-" + test.id,
            `${input.config.strategy.toUpperCase()} ${input.config.shortPeriod}/${input.config.longPeriod}, ${test.id}, ${test.start} to ${test.end}: ${test.returnPercent.toFixed(2)}% return, USD ${test.equity.toFixed(2)} equity, ${test.drawdown.toFixed(2)}% drawdown, ${test.closedTrades} closed trades, USD ${test.fees.toFixed(2)} fees.`,
          ),
        );
      const handoff = (stages: LiveStage[]) => {
        const unique = [
          ...new Set(stages.flatMap((stage) => completed.get(stage) ?? [])),
        ];
        return unique.flatMap((id) => collected.get(id) ?? []).slice(0, 8);
      };

      if (candidate) {
        const technical = await analyzeTechnical(history, null, signal);
        Object.assign(technical.measurements, indicators);
        const research: Research = {
          symbol: input.symbol,
          status: "unavailable",
          facts: [],
          missing: ["No licensed current news provider is configured."],
          summary: { status: "unavailable", evidenceIds: [] },
        };
        const risk = await assessRisk(
          history,
          candidate,
          research,
          null,
          signal,
        );
        report = coordinate(candidate, history, technical, research, risk, []);
      }
      const metrics = item(
        history,
        "technical-indicators",
        `Exploration to ${end}. ${quant.join("; ")}. ${report ? `Trend: ${report.technical.trend}. Support ${availableText(report.technical.measurements.support)}, resistance ${availableText(report.technical.measurements.resistance)}. Levels use recent extrema, moving averages and classical pivots.` : ""}`,
      );
      const hardRisk = () => {
        const risk = report!.risk;
        return [
          item(
            history,
            "risk-rules",
            `Price drawdown ${risk.drawdown.toFixed(2)}%. ${risk.rules.join(" ")} Backtest ${risk.blocked ? "blocked" : "eligible"}.`,
          ),
          item(
            history,
            "risk-assumptions",
            `Single-asset, long-only simulation at next open. USD ${input.config.fee} per fill, ${input.config.slippageBps} bps slippage. No dividends, leverage, taxes or market-impact model. Holdout settings are fixed before execution; repeated re-testing can still overfit.`,
          ),
        ];
      };
      const backtestTool = () => {
        if (!report || report.risk.blocked) return hardRisk();
        if (!backtests.length) {
          backtests = (["explore", "holdout"] as const).map((window) => {
            const test = runLabBacktest(report!, input.config, window);
            return {
              id: window,
              start: test.start,
              end: test.end,
              returnPercent: test.account.returnPercent,
              equity: test.account.equity,
              drawdown: test.stats.maxDrawdown,
              closedTrades: test.stats.completed,
              fees: test.run.fees,
            };
          });
          for (const row of tests()) collected.set(row.id, row);
        }
        return tests();
      };

      for (; position < LIVE_STAGES.length; position++) {
        const stage = LIVE_STAGES[position];
        const trace: LiveTrace = {
          runId,
          stage,
          status: "running",
          attempt: traces.filter((t) => t.stage === stage).length + 1,
          startedAt: now().toISOString(),
          endedAt: null,
          model: deps.model.name,
          tools: [],
          responseIds: [],
          providerModels: [],
          usage: emptyUsage(),
        };
        signal.throwIfAborted();
        traces.push(trace);
        retryStage = stage;
        const emit = (evidence?: EvidenceItem[]) =>
          event({ type: "trace", trace: structuredClone(trace), evidence });
        const agentEvidence = new Set<string>();
        try {
          if (stage === "risk") backtestTool();
          const registry: Record<LiveStage, () => AgentTask["tools"]> = {
            scanner: () => ({
              get_screening_indicators: choice(
                "Get the computed score, threshold result and ranking methodology.",
                [screen, metrics],
              ),
              get_price_history: choice(
                "Get the historical window and observed closing prices.",
                [snap],
              ),
              get_data_freshness: choice(
                "Get coverage and retrieval timestamps.",
                [fresh],
              ),
              get_volume_statistics: choice(
                "Get relative and average volume with momentum context.",
                [metrics],
              ),
            }),
            technical: () => ({
              calculate_indicators: choice(
                "Get deterministic indicators and estimated support/resistance.",
                [metrics, screen],
              ),
              get_price_history: choice(
                "Get the verified history window and latest exploration close.",
                [snap],
              ),
              run_strategy_backtest: {
                description:
                  "Simulate the fixed SMA/EMA settings in exploration and holdout. No order execution.",
                invoke: backtestTool,
              },
            }),
            research: () => ({
              get_sec_filings: {
                description:
                  "Retrieve and identify the registrant and latest available 10-K, 10-Q and 8-K from SEC submissions.",
                invoke: savedSec("get_sec_filings", async () => [
                  ...(await sec.identity()),
                  ...(await sec.filings()),
                ]),
              },
              get_company_financial_facts: {
                description:
                  "Retrieve SEC XBRL revenue, income, operating cash flow and cash. Returns comparable prior-year data where available.",
                invoke: savedSec("get_company_financial_facts", sec.financials),
              },
              get_filing_excerpt: {
                description:
                  "Retrieve a recent filing and extract a bounded risk or event excerpt.",
                arguments: ["10-K", "10-Q", "8-K"],
                invoke: savedSec("get_filing_excerpt", (form) =>
                  sec.excerpt(form as "10-K" | "10-Q" | "8-K"),
                ),
              },
            }),
            risk: () => ({
              get_agent_evidence: choice(
                "Review evidence selected by the technical and company analysts.",
                [
                  ...handoff(["technical"]).slice(0, 4),
                  ...handoff(["research"]).slice(0, 4),
                ],
              ),
              get_risk_metrics: choice(
                "Get hard-rule decisions, data quality and simulation risks.",
                [...hardRisk(), fresh],
              ),
              get_backtest_metrics: choice(
                "Get the locked backtest results or applicable blocking rules.",
                backtests.length ? tests() : hardRisk(),
              ),
            }),
            coordinator: () => ({
              get_agent_evidence: choice(
                "Review verified evidence from screening, technical analysis and company research.",
                [
                  ...handoff(["scanner"]).slice(0, 2),
                  ...handoff(["technical"]).slice(0, 3),
                  ...handoff(["research"]).slice(0, 3),
                ],
              ),
              get_risk_review: choice(
                "Review binding risk constraints and supporting risk evidence.",
                [...hardRisk(), ...handoff(["risk"]).slice(0, 5)],
              ),
              get_backtest_metrics: choice(
                "Get actual simulated metrics and their limitations.",
                backtests.length ? [...tests(), hardRisk()[1]] : hardRisk(),
              ),
            }),
          };
          const prior = Object.entries(findings)
            .map(
              ([agent, finding]) =>
                `${agent}: ${finding.assessment}, ${finding.uncertainty} uncertainty (interpretation)`,
            )
            .join("; ");
          const task: AgentTask = {
            stage,
            symbol: input.symbol,
            instruction: instructions[stage],
            tools: registry[stage](),
            ...(stage === "research"
              ? {
                  requiredTools: [
                    "get_sec_filings",
                    "get_company_financial_facts",
                  ],
                }
              : {}),
            context: JSON.stringify({
              cutoff: end,
              eligible: !!candidate,
              priorInterpretations: prior,
              ...(stage === "risk" || stage === "coordinator"
                ? {
                    hardRules: hardRisk()[0].text,
                    backtestMetrics: tests().map((row) => row.text),
                    priorEvidence: handoff(
                      stage === "risk"
                        ? ["technical", "research"]
                        : ["risk", "technical", "research"],
                    )
                      .slice(0, 5)
                      .map(({ id, origin, text }) => ({
                        id,
                        origin,
                        summary: text.slice(0, 160),
                      })),
                  }
                : {}),
            }),
            onTool(log, evidence) {
              for (const row of evidence) {
                if (
                  !/^[a-z0-9-]{1,80}$/.test(row.id) ||
                  !row.text.trim() ||
                  row.text.length > 1200 ||
                  !row.sources.length ||
                  !row.sources.every(validSource) ||
                  (row.origin === "filing" &&
                    row.sources.some(
                      (source) =>
                        !source.url ||
                        source.date > end ||
                        !["data.sec.gov", "www.sec.gov"].includes(
                          new URL(source.url).hostname,
                        ),
                    )) ||
                  !["market", "calculation", "filing"].includes(row.origin)
                )
                  throw Error("Tool returned invalid evidence.");
                const previous = collected.get(row.id);
                if (
                  previous &&
                  JSON.stringify(previous) !== JSON.stringify(row)
                )
                  throw Error("Tool evidence ID collision.");
                collected.set(row.id, row);
                agentEvidence.add(row.id);
                if (
                  stage === "research" &&
                  row.origin === "filing" &&
                  !companyRows.some((item) => item.id === row.id)
                )
                  companyRows.push(row);
              }
              trace.tools.push(log);
              snapshot("partial");
              emit(evidence);
            },
          };
          if (deps.screening && stage === "risk" && trace.attempt >= 2) {
            const riskEvidence = [
              ...hardRisk(),
              ...tests(),
              ...handoff(["technical"]).slice(0, 2),
              ...handoff(["research"]).slice(0, 2),
            ];
            task.tools = {
              review_risk_evidence: choice(
                "Read verified risk rules, backtests and analyst evidence.",
                riskEvidence,
              ),
            };
            task.maxRounds = 2;
          }
          trace.input = {
            symbol: task.symbol,
            instructions: task.instruction + " " + evidenceInstructions,
            context: task.context,
            cutoff: end,
            tools: Object.keys(task.tools),
          };
          snapshot("partial");
          emit();
          const modelOutput = await deps.model.run(task, trace, signal);
          signal.throwIfAborted();
          if (
            stage === "research" &&
            trace.tools.some(
              (tool) =>
                tool.status === "failed" &&
                task.requiredTools?.includes(tool.name),
            )
          ) {
            throw Error(
              "SEC EDGAR could not provide the required company evidence.",
            );
          }
          findings[stage] = parseFinding(modelOutput, agentEvidence);
          completed.set(stage, findings[stage].evidenceIds);
          trace.status = "completed";
          retryStage = LIVE_STAGES[position + 1];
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
          retryStage =
            trace.attempt < (deps.screening ? 3 : 2) ? stage : undefined;
          finished = !retryStage;
        } finally {
          trace.endedAt = now().toISOString();
        }
        if (trace.status !== "completed") {
          emit();
          return publish(event, "partial");
        }
        if (stage === "scanner" && !candidate) {
          retryStage = undefined;
          skipped = true;
          emit();
          break;
        }
        if (retryStage) snapshot("partial");
        emit();
      }
      finished = true;
      return publish(
        event,
        skipped
          ? "screened-out"
          : companyRows.some(
                (row) =>
                  row.id.startsWith("sec-excerpt-") ||
                  [
                    "sec-revenue",
                    "sec-income",
                    "sec-cashflow",
                    "sec-cash",
                  ].includes(row.id),
              )
            ? "complete"
            : "partial",
      );
    } finally {
      busy = false;
    }
  }
  return { runId, execute };
}
