import type { Candidate, Usage } from "./contracts";
import type {
  AgentFinding,
  EvidenceItem,
  LiveReport,
  LiveTrace,
} from "./live-contracts";
import type { LiveSymbol } from "./universe";

export type DiscoveryRow = {
  symbol: LiveSymbol;
  status: "eligible" | "excluded" | "unscanned";
  reason: string;
  rank?: number;
  candidate?: Candidate;
  latest?: string;
  retrievedAt?: string | null;
  trend?: string;
  rsi?: number | null;
  macd?: number | null;
  drawdown?: number;
};

export type DiscoveryResult = {
  status: "complete" | "partial" | "no-candidates";
  cutoff: string | null;
  methodology: string;
  rows: DiscoveryRow[];
  finalists: LiveSymbol[];
  reports: LiveReport[];
  comparison?: AgentFinding;
  comparisonTrace?: LiveTrace;
  comparisonAttempts?: LiveTrace[];
  screening?:
    | "complete"
    | "local-cap"
    | "provider-cap"
    | "provider-failure"
    | "in-progress";
  expectedResearch?: number;
  evidence: EvidenceItem[];
  marketCredits: number;
  usage: Usage;
};

export type DiscoveryEvent =
  | { type: "research-started"; revision: string }
  | {
      type: "discovery-progress";
      message: string;
      rows?: DiscoveryRow[];
      shortlist?: LiveSymbol[];
    }
  | {
      type: "discovery-trace";
      symbol: LiveSymbol | "comparison";
      trace: LiveTrace;
      evidence?: EvidenceItem[];
    }
  | { type: "discovery-result"; result: DiscoveryResult };
