import "server-only";
import path from "node:path";
import { twelveData } from "../market-data/twelve-data";
import type { MarketSource } from "./contracts";
import { configuredModel, reserveExperimentRun } from "./budget";
import { createLabOpenAI } from "./openai-adapter";
import { mockReasoner } from "./providers";

export const historicalMarket: MarketSource = {
  async history(symbol, signal) {
    signal.throwIfAborted();
    const result = await twelveData.history(symbol);
    signal.throwIfAborted();
    // Avoid a partially formed current UTC daily bar. This adapter never claims a live feed.
    const today = new Date().toISOString().slice(0, 10);
    const bars = result.data?.filter((bar) => bar.date < today) ?? [];
    if (!bars.length) return null;
    return {
      symbol,
      bars,
      stale: result.stale,
      retrievedAt: result.fetchedAt,
      source: {
        id: "twelve-data-" + symbol.toLowerCase(),
        title: "Twelve Data · daily historical bars",
        kind: "historical",
        date: bars.at(-1)!.date,
      },
    };
  },
};

export async function labReasoner(
  name: "mock" | "openai",
  signal: AbortSignal,
) {
  if (name === "mock") return mockReasoner;
  const model = configuredModel(process.env.TRADEX_AGENT_OPENAI_MODEL);
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw Error("OpenAI is unavailable.");
  signal.throwIfAborted();
  await reserveExperimentRun(
    path.resolve(".cache", "tradex-agent-lab", "experiment-1"),
    Number(process.env.TRADEX_AGENT_OPENAI_BUDGET_USD),
  );
  signal.throwIfAborted();
  return createLabOpenAI(apiKey, model);
}
