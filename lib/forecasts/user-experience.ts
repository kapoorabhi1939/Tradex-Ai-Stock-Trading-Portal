import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { getAIUsage } from "@/lib/membership/server";
import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import { tradexForecastProvider } from "./tradex";
import { openAIForecastProvider } from "./openai";
import { anthropicForecastProvider } from "./anthropic";
import type { ForecastResult } from "./types";
import { secureExternalForecast } from "./secure-generation";
import { createForecastSecurityStore } from "./security-store";
import { localUnlimitedRequested } from "./security-config";
export type UserForecastExperience = {
  results: ForecastResult[];
  usage: {
    used: number;
    reserved?: number;
    allowance: number;
    period: string;
    unlimited?: boolean;
  };
};
const inFlight = new Map<string, Promise<UserForecastExperience>>();
export const getUserForecastExperience = cache(
  async (snapshot: TechnicalSnapshot): Promise<UserForecastExperience> => {
    const [{ user }, usage] = await Promise.all([requireUser(), getAIUsage()]);
    const key = [
      user.id,
      snapshot.symbol,
      snapshot.marketDataTimestamp,
      snapshot.observations,
    ].join(":");
    const existing = inFlight.get(key);
    if (existing) return existing;
    const task = (async () => {
      const store = createForecastSecurityStore();
      const developmentOverride = localUnlimitedRequested(process.env);
      const tradex = await tradexForecastProvider.forecast(snapshot);
      const openai = await secureExternalForecast({
        userId: user.id,
        provider: openAIForecastProvider,
        snapshot,
        store,
        developmentOverride,
      });
      const anthropic = await secureExternalForecast({
        userId: user.id,
        provider: anthropicForecastProvider,
        snapshot,
        store,
        developmentOverride,
      });
      let current: UserForecastExperience["usage"] = {
        ...usage,
        unlimited: false,
      };
      if (store)
        try {
          current = {
            ...(await store.usage(user.id)),
            unlimited:
              developmentOverride &&
              [openai, anthropic].some(
                (r) => r.status === "available" && !r.cached,
              ),
          };
        } catch {
          /* External generation already failed closed; keep read-only usage view. */
        }
      return { results: [tradex, openai, anthropic], usage: current };
    })().finally(() => inFlight.delete(key));
    inFlight.set(key, task);
    return task;
  },
);
