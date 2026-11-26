import type { Symbol } from "../algo-preview/types";
import type { MarketCandle } from "../market-data/types";

export const UNIVERSE = ["AAPL", "TSLA", "NVDA"] as const;
export const STAGES = [
  "scanner",
  "technical",
  "research",
  "risk",
  "coordinator",
] as const;
export type Stage = (typeof STAGES)[number];
export const MODELS = {
  mock: "Mock AI · deterministic",
  openai: "OpenAI Responses API",
} as const;
export const MAX_RUN_MS = 45_000;

export type LabInput = {
  symbols: Symbol[];
  minimumMomentum: number;
  maximumVolatility: number;
  data: "fixture" | "twelve-data";
  reasoning: keyof typeof MODELS;
};

export const DEFAULT_INPUT: LabInput = {
  symbols: [...UNIVERSE],
  minimumMomentum: -20,
  maximumVolatility: 50,
  data: "fixture",
  reasoning: "mock",
};

export type Source = {
  id: string;
  title: string;
  kind:
    | "synthetic"
    | "historical"
    | "delayed"
    | "live"
    | "earnings"
    | "fundamentals"
    | "filing"
    | "news"
    | "web";
  date: string;
  url?: string;
};
export type Evidence = { id: string; text: string; sourceId: string };
export type Series = {
  symbol: string;
  explorationCutoff?: string;
  bars: MarketCandle[];
  source: Source;
  stale: boolean;
  retrievedAt: string | null;
};
export type ResearchFact = { source: Source; text: string };
export interface MarketSource {
  history(symbol: Symbol, signal: AbortSignal): Promise<Series | null>;
}
export interface ResearchSource {
  lookup(
    symbol: Symbol,
    asOf: string,
    signal: AbortSignal,
  ): Promise<ResearchFact[]>;
}
export type Usage = {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  estimatedUsd: number;
};
export type Reasoning = {
  status: "mock" | "openai" | "unavailable";
  evidenceIds: string[];
  detail?: string;
};
export interface Reasoner {
  readonly name: keyof typeof MODELS;
  select(
    stage: "technical" | "research" | "risk",
    symbol: Symbol,
    evidence: Evidence[],
    signal: AbortSignal,
  ): Promise<unknown>;
  usage(): Usage;
}
export type StageLog = {
  stage: Stage;
  status: "running" | "completed" | "failed";
  durationMs: number;
  detail: string;
  sourceIds: string[];
};
export type Candidate = {
  symbol: string;
  momentum: number;
  volatility: number;
  maGap: number;
  relativeVolume: number | null;
  score: number;
};
export type Scan = {
  candidates: Candidate[];
  excluded: { symbol: string; reason: string }[];
  methodology: string;
};
export type Technical = {
  symbol: string;
  trend: "bullish" | "neutral" | "bearish";
  measurements: Record<string, number | null>;
  bullish: Evidence[];
  bearish: Evidence[];
  observations: Evidence[];
  missing: string[];
  explanation: Reasoning;
};
export type Research = {
  symbol: string;
  status: "sourced" | "unavailable";
  facts: Evidence[];
  missing: string[];
  summary: Reasoning;
};
export type Risk = {
  symbol: string;
  volatility: number;
  drawdown: number;
  stale: boolean;
  blocked: boolean;
  rules: string[];
  concerns: Evidence[];
  assessment: Reasoning;
};
export type Report = {
  candidate: Candidate;
  technical: Technical;
  research: Research;
  risk: Risk;
  summary: string;
  disagreements: string[];
  missing: string[];
  strategies: {
    strategy: "sma" | "ema";
    shortPeriod: number;
    longPeriod: number;
  }[];
  sources: Source[];
  series: Series;
};
export type LabResult = {
  scan: Scan;
  reports: Report[];
  logs: StageLog[];
  status: "completed" | "partial";
  usage: Usage;
  provenance: {
    input: LabInput;
    asOf: string;
    market: string;
    research: string;
    reasoning: string;
  };
};
export type LabEvent =
  | { type: "stage"; log: StageLog }
  | { type: "scan"; scan: Scan }
  | { type: "result"; result: LabResult }
  | { type: "error"; message: string };

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function numeric(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}
export function labInput(value: unknown): LabInput {
  if (!record(value)) throw Error("Invalid analysis settings.");
  const { symbols, minimumMomentum, maximumVolatility, data, reasoning } =
    value;
  if (
    !Array.isArray(symbols) ||
    !symbols.length ||
    symbols.length > UNIVERSE.length ||
    !symbols.every((s) => UNIVERSE.includes(s)) ||
    new Set(symbols).size !== symbols.length ||
    !numeric(minimumMomentum, -30, 30) ||
    !numeric(maximumVolatility, 5, 150) ||
    (data !== "fixture" && data !== "twelve-data") ||
    (reasoning !== "mock" && reasoning !== "openai")
  )
    throw Error(
      "Select supported symbols and enter screening limits within range.",
    );
  return { symbols, minimumMomentum, maximumVolatility, data, reasoning };
}
export function validDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function validSource(source: Source) {
  if (
    !source ||
    !/^[a-z0-9-]{1,80}$/.test(source.id) ||
    typeof source.title !== "string" ||
    !source.title.trim() ||
    source.title.length > 160 ||
    !validDate(source.date)
  )
    return false;
  if (!source.url)
    return ["synthetic", "historical", "delayed", "live"].includes(source.kind);
  try {
    const url = new URL(source.url);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      source.url.length <= 400
    );
  } catch {
    return false;
  }
}
export function validateSeries(
  series: Series,
  symbol: string,
  asOf: string,
  data: LabInput["data"],
) {
  if (
    !series ||
    series.symbol !== symbol ||
    !validSource(series.source) ||
    series.source.kind !== (data === "fixture" ? "synthetic" : "historical") ||
    typeof series.stale !== "boolean" ||
    !Array.isArray(series.bars) ||
    series.bars.length < 60 ||
    series.bars.length > 400 ||
    (series.retrievedAt !== null &&
      !Number.isFinite(Date.parse(series.retrievedAt)))
  ) {
    throw Error(
      "Unavailable: a valid source and at least 60 daily bars are required.",
    );
  }
  let previous = "";
  for (const bar of series.bars) {
    if (
      !bar ||
      !validDate(bar.date) ||
      bar.date <= previous ||
      bar.date > asOf ||
      ![bar.open, bar.high, bar.low, bar.close].every((n) =>
        numeric(n, 0.0001, 10_000_000),
      ) ||
      bar.low > Math.min(bar.open, bar.close) ||
      bar.high < Math.max(bar.open, bar.close) ||
      (bar.volume !== null && !numeric(bar.volume, 0, Number.MAX_SAFE_INTEGER))
    ) {
      throw Error("Unavailable: malformed or out-of-order OHLCV evidence.");
    }
    previous = bar.date;
  }
  if (series.source.date !== previous)
    throw Error("Unavailable: market evidence date mismatch.");
  return series;
}
export function validateEvidence(evidence: Evidence[], sources: Source[]) {
  if (
    evidence.length > 20 ||
    new Set(evidence.map((item) => item.id)).size !== evidence.length ||
    evidence.some(
      (item) =>
        !/^[a-z0-9-]{1,80}$/.test(item.id) ||
        typeof item.text !== "string" ||
        !item.text.trim() ||
        item.text.length > 300 ||
        !sources.some(
          (source) => source.id === item.sourceId && validSource(source),
        ),
    )
  ) {
    throw Error("Invalid evidence or unsupported source reference.");
  }
  return evidence;
}
export function selectionSchema(evidence: Evidence[]) {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      evidenceIds: {
        type: "array",
        items: { type: "string", enum: evidence.map((item) => item.id) },
      },
    },
    required: ["evidenceIds"],
  };
}
export function validateSelection(
  value: unknown,
  evidence: Evidence[],
): string[] {
  if (
    !record(value) ||
    Object.keys(value).length !== 1 ||
    !Array.isArray(value.evidenceIds) ||
    !value.evidenceIds.length ||
    value.evidenceIds.length > 3 ||
    new Set(value.evidenceIds).size !== value.evidenceIds.length ||
    !value.evidenceIds.every((id) => evidence.some((item) => item.id === id))
  ) {
    throw Error("Reasoner returned unsupported evidence.");
  }
  return value.evidenceIds;
}
