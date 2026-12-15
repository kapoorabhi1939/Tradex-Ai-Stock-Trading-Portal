import type { LiveTrace } from "../agent-preview/live-contracts";
export const INDEXES = {
  SPX: {
    name: "S&P 500",
    proxy: "SPY",
    proxyName: "State Street SPDR S&P 500 ETF Trust",
    mic: "ARCX",
  },
  NDX: {
    name: "Nasdaq-100",
    proxy: "QQQ",
    proxyName: "Invesco QQQ Trust",
    mic: "XNMS",
  },
  DJI: {
    name: "Dow Jones Industrial Average",
    proxy: "DIA",
    proxyName: "State Street SPDR Dow Jones Industrial Average ETF Trust",
    mic: "ARCX",
  },
} as const;
export type IndexId = keyof typeof INDEXES;
export type IndexInput = {
  index: IndexId;
  mode: "direct" | "proxy";
  source: "live" | "saved" | "fixture";
  review: boolean;
};
export type IndexCandle = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
};
export type InstrumentSnapshot = {
  index: IndexId;
  symbol: string;
  name: string;
  type: "Index" | "ETF";
  exchange: string;
  mic: string;
  currency: "USD";
  retrievedAt: string;
  daily: IndexCandle[];
  intraday: IndexCandle[];
};
export type IndexForecast = {
  status: "available" | "unavailable";
  reason?: string;
  index: IndexId;
  mode: "direct" | "proxy";
  source: "live" | "saved" | "fixture";
  generatedAt: string;
  generatedNewYork: string;
  target?: { date: string; open: string; close: string };
  instrument?: Omit<InstrumentSnapshot, "daily" | "intraday">;
  observation?: {
    level: number;
    timestamp: string;
    ageMinutes: number;
    kind: "completed daily close" | "completed 5-minute candle";
  };
  estimate?: {
    close: number;
    points: number;
    percent: number;
    direction: "up" | "down" | "flat";
    lower: number;
    upper: number;
  };
  method?: {
    name: string;
    formula: string;
    drift: number;
    remainingFraction: number;
    samples: number;
    interval: string;
  };
  indicators?: Record<string, number | null>;
  evaluation?: {
    samples: number;
    from: string;
    through: string;
    forecastMaePercent: number;
    naiveMaePercent: number;
  };
  agents: {
    stage: string;
    title: string;
    status: string;
    findings: string[];
  }[];
  traces: LiveTrace[];
  limitations: string[];
};
export function parseIndexInput(value: unknown): IndexInput {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid index settings.");
  const row = value as Record<string, unknown>;
  if (
    Object.keys(row).some(
      (key) => !["index", "mode", "source", "review"].includes(key),
    ) ||
    typeof row.index !== "string" ||
    !Object.hasOwn(INDEXES, row.index) ||
    !["direct", "proxy"].includes(String(row.mode)) ||
    !["live", "saved", "fixture"].includes(String(row.source)) ||
    typeof row.review !== "boolean"
  )
    throw Error("Choose a supported index, instrument and data mode.");
  return row as IndexInput;
}
