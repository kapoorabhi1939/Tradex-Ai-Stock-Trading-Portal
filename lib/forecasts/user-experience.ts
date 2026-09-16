import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { getAIUsage } from "@/lib/membership/server";
import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import { normalizeExternalForecast } from "./schema";
import { tradexForecastProvider } from "./tradex";
import { openAIForecastProvider } from "./openai";
import { anthropicForecastProvider } from "./anthropic";
import type { ForecastProvider, ForecastResult } from "./types";

export type UserForecastExperience = {
  results: ForecastResult[];
  usage: { used: number; allowance: number; period: string };
};

const inFlight = new Map<string, Promise<UserForecastExperience>>();

function unavailable(
  provider: "openai" | "anthropic",
  message: string,
): ForecastResult {
  return { provider, status: "unavailable", message };
}

async function cachedForecast(
  db: Awaited<ReturnType<typeof requireUser>>["db"],
  userId: string,
  provider: "openai" | "anthropic",
  snapshot: TechnicalSnapshot,
): Promise<ForecastResult | null> {
  const result = await db
    .from("ai_forecasts")
    .select("forecast")
    .eq("user_id", userId)
    .eq("symbol", snapshot.symbol)
    .eq("provider", provider)
    .eq("market_snapshot_at", snapshot.marketDataTimestamp)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (result.error || !result.data?.forecast) return null;
  try {
    const value = result.data.forecast as Record<string, unknown>;
    const model = typeof value.model === "string" ? value.model : provider;
    const generatedAt =
      typeof value.generatedAt === "string" ? value.generatedAt : undefined;
    const cachedPrice = Number(value.currentPrice);
    const cachedTimestamp =
      typeof value.marketDataTimestamp === "string"
        ? value.marketDataTimestamp
        : snapshot.marketDataTimestamp;
    const cacheSnapshot = {
      ...snapshot,
      currentPrice:
        Number.isFinite(cachedPrice) && cachedPrice > 0
          ? cachedPrice
          : snapshot.currentPrice,
      marketDataTimestamp: cachedTimestamp,
    };
    return {
      provider,
      status: "available",
      cached: true,
      forecast: normalizeExternalForecast(value, {
        provider,
        model,
        snapshot: cacheSnapshot,
        generatedAt,
      }),
    };
  } catch {
    return null;
  }
}

async function storeForecast(
  db: Awaited<ReturnType<typeof requireUser>>["db"],
  result: ForecastResult,
  snapshot: TechnicalSnapshot,
) {
  if (result.status !== "available" || result.provider === "tradex")
    return false;
  const expires = new Date(Date.now() + 45 * 60 * 1000).toISOString();
  const saved = await db.rpc("record_ai_forecast", {
    requested_symbol: snapshot.symbol,
    requested_provider: result.provider,
    snapshot_at: snapshot.marketDataTimestamp,
    forecast_payload: result.forecast,
    source_payload: result.forecast.sources,
    valid_until: expires,
  });
  return !saved.error;
}

async function releaseGeneration(
  db: Awaited<ReturnType<typeof requireUser>>["db"],
  symbol: string,
  provider: "openai" | "anthropic",
) {
  await db.rpc("release_ai_generation", {
    requested_symbol: symbol,
    requested_provider: provider,
  });
}
async function resolveExternal(
  provider: ForecastProvider,
  providerId: "openai" | "anthropic",
  snapshot: TechnicalSnapshot,
  db: Awaited<ReturnType<typeof requireUser>>["db"],
  userId: string,
  hasAllowance: boolean,
): Promise<ForecastResult> {
  if (!provider.configured()) return provider.forecast(snapshot);
  const cached = await cachedForecast(db, userId, providerId, snapshot);
  if (cached) return cached;
  if (!hasAllowance) {
    return unavailable(
      providerId,
      "Your monthly AI forecast allowance has been used. Tradex Forecast remains available.",
    );
  }
  const claim = await db.rpc("claim_ai_generation", {
    requested_symbol: snapshot.symbol,
    requested_provider: providerId,
  });
  if (claim.error)
    return unavailable(
      providerId,
      "Forecast generation could not be coordinated securely. Try again shortly.",
    );
  if (claim.data !== true)
    return unavailable(
      providerId,
      "A forecast is already being generated for this symbol. Refresh shortly.",
    );
  const result = await provider.forecast(snapshot);
  if (result.status !== "available") {
    await releaseGeneration(db, snapshot.symbol, providerId);
    return result;
  }
  const saved = await storeForecast(db, result, snapshot);
  if (!saved) {
    await releaseGeneration(db, snapshot.symbol, providerId);
    return unavailable(
      providerId,
      "The forecast completed but could not be securely recorded. Try again shortly.",
    );
  }
  return result;
}

export const getUserForecastExperience = cache(
  async (snapshot: TechnicalSnapshot): Promise<UserForecastExperience> => {
    const [{ db, user }, usage] = await Promise.all([
      requireUser(),
      getAIUsage(),
    ]);
    const key = `${user.id}:${snapshot.symbol}:${snapshot.marketDataTimestamp}:${snapshot.observations}`;
    const existing = inFlight.get(key);
    if (existing) return existing;
    const task = (async () => {
      const remaining = Math.max(0, usage.allowance - usage.used);
      const tradex = await tradexForecastProvider.forecast(snapshot);
      const openai = await resolveExternal(
        openAIForecastProvider,
        "openai",
        snapshot,
        db,
        user.id,
        remaining >= 1,
      );
      const openAIConsumed =
        openai.status === "available" &&
        !openai.cached &&
        openAIForecastProvider.configured()
          ? 1
          : 0;
      const anthropic = await resolveExternal(
        anthropicForecastProvider,
        "anthropic",
        snapshot,
        db,
        user.id,
        remaining - openAIConsumed >= 1,
      );
      const consumed =
        openAIConsumed +
        (anthropic.status === "available" &&
        !anthropic.cached &&
        anthropicForecastProvider.configured()
          ? 1
          : 0);
      return {
        results: [tradex, openai, anthropic],
        usage: {
          used: Math.min(usage.allowance, usage.used + consumed),
          allowance: usage.allowance,
          period: usage.period,
        },
      };
    })().finally(() => inFlight.delete(key));
    inFlight.set(key, task);
    return task;
  },
);
