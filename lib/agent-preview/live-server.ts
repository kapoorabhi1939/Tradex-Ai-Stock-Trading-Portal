import "server-only";
import { cachedDailyRange } from "../market-data/twelve-data";
import { parseLiveSeries, marketParams } from "./live-market";
import { singleRun } from "./admission";
import type { LiveInput } from "./live-contracts";
import { abortable } from "./stages";

const shared = globalThis as typeof globalThis & {
  tradexSecCache?: Map<string, { body: string; until: number }>;
  tradexSecNext?: number;
  tradexLiveAdmission?: ReturnType<typeof singleRun>;
  tradexSecBlocked?: number;
};
export const liveAdmission = (shared.tradexLiveAdmission ??= singleRun());
const secCache = (shared.tradexSecCache ??= new Map());

export async function secGet(url: string, signal: AbortSignal) {
  const target = new URL(url);
  if (
    !["data.sec.gov", "www.sec.gov"].includes(target.hostname) ||
    target.protocol !== "https:" ||
    target.username ||
    target.password ||
    target.port ||
    target.search
  )
    throw Error("Unexpected SEC source.");
  signal.throwIfAborted();
  const cached = secCache.get(url);
  if (cached && cached.until > Date.now()) return cached.body;
  if ((shared.tradexSecBlocked ?? 0) > Date.now())
    throw Error("SEC EDGAR is temporarily rate limited.");
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(8_000)]);
  const slot = Math.max(shared.tradexSecNext ?? 0, Date.now());
  shared.tradexSecNext = slot + 350;
  if (slot > Date.now()) {
    await abortable(
      () => new Promise((resolve) => setTimeout(resolve, slot - Date.now())),
      deadline,
    );
  }
  const response = await fetch(url, {
    headers: {
      "User-Agent": process.env.TRADEX_AGENT_SEC_USER_AGENT!.trim(),
      Accept:
        target.hostname === "data.sec.gov" ? "application/json" : "text/html",
    },
    signal: deadline,
    redirect: "error",
    cache: "no-store",
  });
  if (response.status === 429 || response.status === 403) {
    shared.tradexSecBlocked = Date.now() + 60_000;
    await response.body?.cancel().catch(() => {});
    throw Error("SEC EDGAR is temporarily rate limited.");
  }
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw Error("SEC EDGAR did not provide the requested document.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0,
    body = "";
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.length;
      if (size > 12_000_000)
        throw Error("SEC document exceeds the local download limit.");
      body += decoder.decode(next.value, { stream: true });
    }
    body += decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (secCache.size >= 8) secCache.delete(secCache.keys().next().value!);
  secCache.set(url, { body, until: Date.now() + 60 * 60_000 });
  return body;
}

export async function loadLiveMarket(
  params: LiveInput,
  signal: AbortSignal,
  beforeCredit?: () => void,
) {
  signal.throwIfAborted();
  const result = await cachedDailyRange(
    marketParams(params),
    (wire) => {
      try {
        return {
          series: parseLiveSeries(wire, params, new Date().toISOString()),
          issue: null,
        };
      } catch (error) {
        return {
          series: null,
          issue:
            error instanceof Error &&
            error.message.startsWith("Twelve Data returned")
              ? error.message
              : "Twelve Data returned malformed historical candles.",
        };
      }
    },
    Number(process.env.TRADEX_AGENT_MARKET_CREDITS_PER_MINUTE || 1),
    Number(process.env.TRADEX_AGENT_MARKET_CREDITS_PER_DAY || 15),
    beforeCredit,
  );
  signal.throwIfAborted();
  if (!result.data || !result.fetchedAt) {
    throw Error(
      result.error
        ? "Twelve Data: " + result.error
        : "Twelve Data historical data unavailable.",
    );
  }
  if (!result.data.series)
    throw Error(result.data.issue ?? "Twelve Data history failed validation.");
  return {
    ...result.data.series,
    retrievedAt: result.fetchedAt,
    stale: result.stale || result.data.series.stale,
  };
}
