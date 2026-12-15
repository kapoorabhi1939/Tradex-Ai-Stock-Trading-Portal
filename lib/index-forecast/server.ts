import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cachedResearchSeries } from "../market-data/twelve-data";
import { proxySnapshot } from "./normalize";
import { closingForecast } from "./baseline";
import { quantitativeReviews } from "./agents";
import { INDEXES, type IndexInput, type IndexForecast } from "./contracts";
import { nyTime, targetSession } from "./calendar";
import { syntheticIndexForecast } from "./synthetic";

export async function buildIndexForecast(
  input: IndexInput,
): Promise<IndexForecast> {
  const now = new Date();
  const empty: IndexForecast = {
    status: "unavailable",
    ...input,
    generatedAt: now.toISOString(),
    generatedNewYork: nyTime(now),
    agents: [],
    traces: [],
    limitations: [],
  };
  if (input.mode === "direct")
    return {
      ...empty,
      reason: `Direct index data unavailable. A verified U.S. index listing for ${input.index} has not been established with this provider. Select ${INDEXES[input.index].proxy} ETF proxy research to estimate the ETF’s USD closing price.`,
    };
  if (input.source === "fixture") return syntheticIndexForecast(input);
  try {
    if (input.source === "saved") {
      if (
        process.env.NODE_ENV !== "development" ||
        process.env.VERCEL ||
        process.env.NETLIFY
      )
        throw Error(
          "Saved local demonstration data is unavailable in this environment.",
        );
      const probe = JSON.parse(
        await readFile(
          path.resolve(".cache/tradex-index-probe/approval-20261119.json"),
          "utf8",
        ),
      );
      const symbol = INDEXES[input.index].proxy;
      const daily = probe.requests.find(
        (row: { params: { symbol: string; interval: string } }) =>
          row.params.symbol === symbol && row.params.interval === "1day",
      );
      const intraday = probe.requests.find(
        (row: { params: { symbol: string; interval: string } }) =>
          row.params.symbol === symbol && row.params.interval === "5min",
      );
      if (!daily?.data || !intraday?.data)
        throw Error(
          "No verified saved ETF snapshot exists for this selection.",
        );
      const at = new Date(intraday.at);
      const snapshot = proxySnapshot(
        input.index,
        daily.data,
        intraday.data,
        intraday.at,
      );
      return quantitativeReviews(closingForecast(input, snapshot, at));
    }
    const target = targetSession(now);
    const daily = await cachedResearchSeries(
      INDEXES[input.index].proxy,
      "1day",
    );
    if (!daily.data || daily.stale)
      throw Error(daily.error ?? "Daily history is unavailable.");
    let intraday: unknown;
    let retrievedAt = daily.fetchedAt!;
    if (now.getTime() >= Date.parse(target.open)) {
      const result = await cachedResearchSeries(
        INDEXES[input.index].proxy,
        "5min",
      );
      if (!result.data || result.stale)
        throw Error(result.error ?? "Current intraday data is unavailable.");
      intraday = result.data;
      retrievedAt = result.fetchedAt!;
    }
    return quantitativeReviews(
      closingForecast(
        input,
        proxySnapshot(input.index, daily.data, intraday, retrievedAt),
        now,
      ),
    );
  } catch (error) {
    return {
      ...empty,
      reason:
        error instanceof Error &&
        !/ENOENT|EACCES|JSON|Unexpected token/.test(error.message)
          ? error.message.slice(0, 220)
          : "No valid saved market snapshot is available for this instrument.",
    };
  }
}
