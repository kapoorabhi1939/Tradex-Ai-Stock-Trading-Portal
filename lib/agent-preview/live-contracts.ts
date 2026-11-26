import { DEFAULT_CONFIG, type Config } from "../algo-preview/types";
import {
  DEFAULT_INPUT,
  numeric,
  record,
  validDate,
  type LabEvent,
  type Report,
  type Source,
  type Usage,
} from "./contracts";

import { isLiveSymbol, type LiveSymbol } from "./universe";

export const DAY = 86_400_000;
export const LIVE_TIMEOUT_MS = 100_000;
export const LIVE_STAGES = [
  "scanner",
  "technical",
  "research",
  "risk",
  "coordinator",
] as const;
export type LiveStage = (typeof LIVE_STAGES)[number];
export const ASSESSMENTS = [
  "bullish evidence",
  "bearish evidence",
  "mixed / neutral evidence",
  "insufficient evidence",
] as const;
export type Assessment = (typeof ASSESSMENTS)[number];

export type LiveInput = {
  symbol: LiveSymbol;
  start: string;
  end: string;
  minimumMomentum: number;
  maximumVolatility: number;
  config: Config;
};

export function exchangeToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "America/New_York",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => parts.find((p) => p.type === key)!.value)
    .join("-");
}

export function defaultDates() {
  const end = new Date(Date.parse(exchangeToday()) - DAY);
  return {
    start: new Date(end.getTime() - 470 * DAY).toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

export function parseLiveInput(
  raw: unknown,
  today = exchangeToday(),
): LiveInput {
  if (!record(raw)) throw Error("Invalid live research settings.");
  const { start, end, symbol, strategy, fee, slippageBps } = raw;
  if (
    !validDate(start) ||
    !validDate(end) ||
    end >= today ||
    Date.parse(end) - Date.parse(start) < 110 * DAY ||
    Date.parse(end) - Date.parse(start) > 520 * DAY
  ) {
    throw Error(
      "Choose a 110–520 day range ending before today's New York market session.",
    );
  }
  const {
    minimumMomentum = DEFAULT_INPUT.minimumMomentum,
    maximumVolatility = DEFAULT_INPUT.maximumVolatility,
  } = raw;
  if (
    !isLiveSymbol(symbol) ||
    !numeric(minimumMomentum, -30, 30) ||
    !numeric(maximumVolatility, 5, 150)
  )
    throw Error("Choose a supported ticker and screening thresholds.");
  if (
    (strategy !== "sma" && strategy !== "ema") ||
    !numeric(fee, 0, 1000) ||
    Math.abs(fee * 100 - Math.round(fee * 100)) > 1e-8 ||
    !numeric(slippageBps, 0, 100)
  ) {
    throw Error("Choose SMA or EMA and enter a valid commission and slippage.");
  }
  return {
    symbol,
    start,
    end,
    minimumMomentum,
    maximumVolatility,
    config: {
      ...DEFAULT_CONFIG,
      symbol,
      strategy,
      fee,
      slippageBps,
      shortPeriod: strategy === "sma" ? 10 : 12,
      longPeriod: strategy === "sma" ? 30 : 26,
    },
  };
}

export type EvidenceItem = {
  id: string;
  text: string;
  sources: Source[];
  origin: "market" | "filing" | "calculation";
};
export type AgentFinding = {
  assessment: Assessment;
  evidenceIds: string[];
  missingIds: string[];
  uncertainty: "limited" | "material";
};
export type AgentToolLog = {
  name: string;
  callId: string;
  arguments?: { form?: string };
  startedAt?: string;
  endedAt?: string;
  sources?: Source[];
  status: "completed" | "unavailable" | "failed";
  durationMs: number;
  evidenceIds: string[];
};
export type LiveTrace = {
  runId: string;
  stage: LiveStage;
  status:
    | "running"
    | "completed"
    | "failed"
    | "interrupted"
    | "cancelled"
    | "waiting";
  attempt: number;
  startedAt: string | null;
  endedAt: string | null;
  model: string;
  responseIds: string[];
  input?: {
    symbol: string;
    instructions: string;
    context: string;
    cutoff: string;
    tools: string[];
  };
  providerModels?: string[];
  tools: AgentToolLog[];
  usage: Usage;
  error?: string;
};
export type BacktestEvidence = {
  id: "explore" | "holdout";
  start: string;
  end: string;
  returnPercent: number;
  equity: number;
  drawdown: number;
  closedTrades: number;
  fees: number;
};
export type LiveReport = {
  runId: string;
  input: LiveInput;
  status: "complete" | "partial" | "screened-out";
  report: Report | null;
  findings: Partial<Record<LiveStage, AgentFinding>>;
  evidence: EvidenceItem[];
  traces: LiveTrace[];
  usage: Usage;
  backtests: BacktestEvidence[];
  missing: string[];
  latest: {
    close: number;
    date: string;
    retrievedAt: string;
    adjustment: "splits";
    gaps: string[];
  } | null;
  retryStage?: LiveStage;
};
export type LiveEvent =
  | Exclude<LabEvent, { type: "result" }>
  | { type: "trace"; trace: LiveTrace; evidence?: EvidenceItem[] }
  | { type: "research-started"; revision: string }
  | { type: "live-run"; runId: string }
  | { type: "live-result"; result: LiveReport };

export const UNAVAILABLE: Record<string, string> = {
  "fresh-news": "No licensed news source is configured.",
  "forward-looking":
    "Future performance and future catalysts cannot be verified.",
  "filing-coverage":
    "SEC evidence is limited to the filings and financial facts retrieved.",
  "market-quality":
    "Missing or aged market observations limit this assessment.",
  "backtest-limits":
    "Simulation omits dividends, tax, market impact and liquidity constraints.",
  "filings-unavailable":
    "SEC filings or financial facts were unavailable or incomplete.",
};

export function parseFinding(
  raw: unknown,
  allowed: ReadonlySet<string>,
): AgentFinding {
  if (
    !record(raw) ||
    Object.keys(raw).length !== 4 ||
    !ASSESSMENTS.some((a) => a === raw.assessment) ||
    (raw.uncertainty !== "limited" && raw.uncertainty !== "material") ||
    !Array.isArray(raw.evidenceIds) ||
    raw.evidenceIds.length < 1 ||
    raw.evidenceIds.length > 6 ||
    !raw.evidenceIds.every((id) => typeof id === "string" && allowed.has(id)) ||
    new Set(raw.evidenceIds).size !== raw.evidenceIds.length ||
    !Array.isArray(raw.missingIds) ||
    raw.missingIds.length > 5 ||
    !raw.missingIds.every(
      (id) => typeof id === "string" && Object.hasOwn(UNAVAILABLE, id),
    ) ||
    new Set(raw.missingIds).size !== raw.missingIds.length
  ) {
    throw Error(
      "Model returned an unsupported assessment or evidence reference.",
    );
  }
  return {
    assessment: raw.assessment as Assessment,
    evidenceIds: raw.evidenceIds,
    missingIds: raw.missingIds,
    uncertainty: raw.uncertainty,
  };
}
