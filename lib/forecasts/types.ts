import type { TechnicalSnapshot } from "@/lib/technical-analysis";

export type ForecastProviderId = "tradex" | "openai" | "anthropic";
export type ForecastDirection = "bullish" | "neutral" | "bearish";
export type ForecastHorizon = { target: number; low: number; high: number };
export type ForecastSource = {
  title: string;
  url: string;
  publisher?: string;
  publishedAt?: string;
};
export type Forecast = {
  provider: ForecastProviderId;
  model: string;
  direction: ForecastDirection;
  score?: number;
  confidence: number;
  currentPrice: number;
  sevenDay: ForecastHorizon;
  thirtyDay: ForecastHorizon;
  summary: string;
  bullFactors: string[];
  bearFactors: string[];
  reasons: string[];
  risks: string[];
  sources: ForecastSource[];
  generatedAt: string;
  marketDataTimestamp: string;
  researchPerformed: boolean;
};
export type ForecastStatus =
  | "available"
  | "not_connected"
  | "unavailable"
  | "rate_limited"
  | "invalid_response";
export type ForecastResult =
  | {
      provider: ForecastProviderId;
      status: "available";
      forecast: Forecast;
      cached?: boolean;
      /** Server-only dispatch receipt; stripped by secure-generation. */
      providerReceipt?: string;
    }
  | {
      provider: ForecastProviderId;
      status: Exclude<ForecastStatus, "available">;
      message: string;
      failureDisposition?: "confirmed" | "ambiguous";
    };
export interface ForecastProvider {
  readonly id: ForecastProviderId;
  readonly label: string;
  readonly model?: string;
  configured(): boolean;
  forecast(snapshot: TechnicalSnapshot): Promise<ForecastResult>;
}
