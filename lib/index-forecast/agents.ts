import {
  LIVE_STAGES,
  parseFinding,
  type EvidenceItem,
  type LiveStage,
  type LiveTrace,
} from "../agent-preview/live-contracts";
import { emptyUsage } from "../agent-preview/providers";
import type { LiveModel } from "../agent-preview/live-model";
import {
  researchFailure,
  interruption,
} from "../agent-preview/local-checkpoint";
import type { IndexForecast } from "./contracts";

export const indexAgentTitles: Record<LiveStage, string> = {
  scanner: "Market Scanner",
  technical: "Technical Analyst",
  research: "Research Analyst",
  risk: "Risk Analyst",
  coordinator: "Coordinator",
};
export function quantitativeReviews(report: IndexForecast): IndexForecast {
  if (
    !report.estimate ||
    !report.method ||
    !report.observation ||
    !report.indicators ||
    !report.evaluation
  )
    return report;
  const metrics = report.indicators;
  const notes: Record<LiveStage, string[]> = {
    scanner: [
      `The selected instrument is ${report.instrument!.symbol}, an ETF proxy. Its last verified price was ${report.observation.level.toFixed(2)} USD per share.`,
      `The 20-session price change was ${metrics.momentum20?.toFixed(2) ?? "unavailable"}% and annualized volatility was ${metrics.volatility20?.toFixed(2) ?? "unavailable"}%.`,
    ],
    technical: [
      `RSI(14) was ${metrics.rsi14?.toFixed(2) ?? "unavailable"}. SMA(20) was ${metrics.sma20?.toFixed(2) ?? "unavailable"}.`,
      `The fixed quantitative baseline estimates ${report.estimate.close.toFixed(2)} USD per share at the target close.`,
    ],
    research: [
      "The retrieved market-level evidence consists of Twelve Data OHLCV history and the verified XNYS session calendar.",
      "Current macro news, constituent fundamentals and breadth were not retrieved. Company SEC analysis is excluded from this index workflow.",
    ],
    risk: [
      report.method.interval,
      `Walk-forward mean absolute error was ${report.evaluation.forecastMaePercent.toFixed(3)}%, versus ${report.evaluation.naiveMaePercent.toFixed(3)}% for the previous-close baseline over ${report.evaluation.samples} observations.`,
      "ETF tracking error and unobserved market events can invalidate the closing estimate.",
    ],
    coordinator: [
      `The baseline points ${report.estimate.direction}, with a historical residual range of ${report.estimate.lower.toFixed(2)}–${report.estimate.upper.toFixed(2)} USD per share.`,
      "This assessment retains the baseline calculation and the recorded data limitations.",
    ],
  };
  return {
    ...report,
    agents: LIVE_STAGES.map((stage) => ({
      stage,
      title: indexAgentTitles[stage],
      status: "Calculated evidence available",
      findings: notes[stage],
    })),
  };
}

function evidenceFor(report: IndexForecast): EvidenceItem[] {
  const source = {
    id: "index-market",
    title: `Twelve Data ${report.instrument!.symbol} history`,
    date: report.target!.date,
    kind: "historical" as const,
  };
  return report.agents.map((agent) => ({
    id: "index-" + agent.stage,
    origin: "calculation" as const,
    sources: [source],
    text: agent.findings.join(" ").slice(0, 1100),
  }));
}

export async function reviewIndex(
  forecast: IndexForecast,
  model: LiveModel,
  signal: AbortSignal,
  save: (report: IndexForecast) => void,
): Promise<IndexForecast> {
  const report = structuredClone(forecast);
  const evidence = evidenceFor(report);
  for (const agent of report.agents) {
    if (
      !report.traces.some(
        (trace) => trace.stage === agent.stage && trace.status === "completed",
      )
    )
      agent.status = "Waiting for OpenAI review";
  }
  for (const stage of LIVE_STAGES) {
    const attempts = report.traces.filter((trace) => trace.stage === stage);
    if (attempts.some((trace) => trace.status === "completed")) continue;
    if (attempts.length >= 2) break;
    signal.throwIfAborted();
    const prior = attempts.at(-1);
    if (prior?.status === "running") {
      prior.status = "interrupted";
      prior.error = "Execution stopped before a validated result was saved.";
      prior.endedAt = new Date().toISOString();
    }
    const trace: LiveTrace = {
      runId: "index-" + report.generatedAt,
      stage,
      attempt: attempts.length + 1,
      status: "running",
      model: model.name,
      startedAt: new Date().toISOString(),
      endedAt: null,
      tools: [],
      responseIds: [],
      providerModels: [],
      usage: emptyUsage(),
    };
    report.traces.push(trace);
    const currentAgent = report.agents.find((agent) => agent.stage === stage)!;
    currentAgent.status = "OpenAI review running";
    const instruction = `You are the ${indexAgentTitles[stage]} for an index ETF proxy closing forecast. Review only validated market-level evidence, the fixed numerical baseline, and previous agent handoffs. Do not invent a price, news, constituents, confidence or company fundamentals. The quantitative baseline and historical evaluation are binding. Explain evidence conflicts using the structured finding schema.`;
    const context = JSON.stringify({
      target: report.target,
      observation: report.observation,
      baseline: report.estimate,
      method: report.method,
      evaluation: report.evaluation,
      handoffs: report.agents.filter(
        (agent) =>
          LIVE_STAGES.indexOf(agent.stage as LiveStage) <
          LIVE_STAGES.indexOf(stage),
      ),
    });
    trace.input = {
      symbol: report.instrument!.symbol,
      instructions: instruction,
      context,
      cutoff: report.generatedAt,
      tools: ["get_verified_index_evidence"],
    };
    save(report);
    try {
      const cited = new Set<string>();
      const result = await model.run(
        {
          stage,
          symbol: report.instrument!.symbol,
          instruction,
          context,
          maxRounds: 2,
          tools: {
            get_verified_index_evidence: {
              description:
                "Read verified index proxy observations, baseline, technical factors, limitations and historical evaluation.",
              invoke: () => evidence,
            },
          },
          onTool(tool, items) {
            if (items.some((item) => !evidence.includes(item)))
              throw Error("Tool returned invalid evidence.");
            trace.tools.push(tool);
            items.forEach((item) => cited.add(item.id));
            save(report);
          },
        },
        trace,
        signal,
      );
      signal.throwIfAborted();
      const finding = parseFinding(result, cited);
      const agent = report.agents.find((agent) => agent.stage === stage)!;
      agent.status = "OpenAI review completed";
      agent.findings = [
        `${finding.assessment} · ${finding.uncertainty} uncertainty.`,
        ...finding.evidenceIds.flatMap(
          (id) => evidence.find((item) => item.id === id)?.text ?? [],
        ),
      ];
      trace.status = "completed";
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
      currentAgent.status = signal.aborted
        ? "OpenAI review interrupted"
        : "OpenAI review failed";
    }
    trace.endedAt = new Date().toISOString();
    save(report);
    if (trace.status !== "completed") break;
  }
  return report;
}
