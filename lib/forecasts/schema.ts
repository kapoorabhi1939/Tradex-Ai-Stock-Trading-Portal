import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import type {
  Forecast,
  ForecastDirection,
  ForecastProviderId,
  ForecastSource,
} from "./types";

export const externalForecastJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    direction: { type: "string", enum: ["bullish", "neutral", "bearish"] },
    confidence: { type: "integer" },
    sevenDay: {
      type: "object",
      additionalProperties: false,
      properties: {
        target: { type: "number" },
        low: { type: "number" },
        high: { type: "number" },
      },
      required: ["target", "low", "high"],
    },
    thirtyDay: {
      type: "object",
      additionalProperties: false,
      properties: {
        target: { type: "number" },
        low: { type: "number" },
        high: { type: "number" },
      },
      required: ["target", "low", "high"],
    },
    reasons: { type: "array", items: { type: "string" }, minItems: 1 },
    risks: { type: "array", items: { type: "string" }, minItems: 1 },
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          url: { type: "string", format: "uri" },
          publisher: { type: "string" },
          publishedAt: { type: "string" },
        },
        required: ["title", "url", "publisher", "publishedAt"],
      },
    },
    researchPerformed: { type: "boolean" },
  },
  required: [
    "direction",
    "confidence",
    "sevenDay",
    "thirtyDay",
    "reasons",
    "risks",
    "sources",
    "researchPerformed",
  ],
} as const;

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Forecast output must be an object.");
  return value as Record<string, unknown>;
};
const finite = (value: unknown) => {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error("Forecast prices must be finite numbers.");
  return value;
};
const textList = (value: unknown, field: string) => {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8)
    throw new Error(`${field} must contain between one and eight items.`);
  const items = value.map((item) =>
    typeof item === "string" ? item.trim() : "",
  );
  if (items.some((item) => !item || item.length > 500))
    throw new Error(`${field} contains an invalid item.`);
  return items;
};
function horizon(value: unknown) {
  const item = record(value);
  const target = finite(item.target);
  const low = finite(item.low);
  const high = finite(item.high);
  if (low <= 0 || target <= 0 || high <= 0 || low > target || target > high)
    throw new Error(
      "Forecast ranges must be positive and ordered low to high.",
    );
  return { target, low, high };
}
function sources(value: unknown, researchPerformed: boolean): ForecastSource[] {
  if (!Array.isArray(value) || value.length > 12)
    throw new Error("Forecast sources are invalid.");
  const normalized = value.map((entry) => {
    const item = record(entry);
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const url = typeof item.url === "string" ? item.url.trim() : "";
    const publisher =
      typeof item.publisher === "string" ? item.publisher.trim() : "";
    const publishedAt =
      typeof item.publishedAt === "string" ? item.publishedAt.trim() : "";
    if (!title || title.length > 240)
      throw new Error("Source title is invalid.");
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error("Source URL is invalid.");
    }
    if (!["https:", "http:"].includes(parsed.protocol))
      throw new Error("Source URL must use HTTP or HTTPS.");
    return {
      title,
      url: parsed.toString(),
      ...(publisher ? { publisher } : {}),
      ...(publishedAt ? { publishedAt } : {}),
    };
  });
  if (researchPerformed && normalized.length === 0)
    throw new Error("Completed web research must include sources.");
  if (!researchPerformed && normalized.length > 0)
    throw new Error("Sources cannot be claimed without web research.");
  return normalized;
}

export function normalizeExternalForecast(
  value: unknown,
  context: {
    provider: Exclude<ForecastProviderId, "tradex">;
    model: string;
    snapshot: TechnicalSnapshot;
    generatedAt?: string;
  },
): Forecast {
  const item = record(value);
  const direction = item.direction;
  if (!(["bullish", "neutral", "bearish"] as unknown[]).includes(direction))
    throw new Error("Forecast direction is invalid.");
  const confidence = finite(item.confidence);
  if (!Number.isInteger(confidence) || confidence < 0 || confidence > 100)
    throw new Error("Forecast confidence must be an integer from 0 to 100.");
  if (typeof item.researchPerformed !== "boolean")
    throw new Error("Forecast research state is missing.");
  return {
    provider: context.provider,
    model: context.model,
    direction: direction as ForecastDirection,
    confidence,
    currentPrice: context.snapshot.currentPrice,
    sevenDay: horizon(item.sevenDay),
    thirtyDay: horizon(item.thirtyDay),
    reasons: textList(item.reasons, "Reasons"),
    risks: textList(item.risks, "Risks"),
    sources: sources(item.sources, item.researchPerformed),
    generatedAt: context.generatedAt ?? new Date().toISOString(),
    marketDataTimestamp: context.snapshot.marketDataTimestamp,
    researchPerformed: item.researchPerformed,
  };
}
