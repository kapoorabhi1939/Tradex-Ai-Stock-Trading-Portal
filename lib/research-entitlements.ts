import { canAccessAssetClass } from "./membership/entitlements";
import type { PlanKey } from "./membership/types";

const etfSymbols = new Set(["SPY", "QQQ", "DIA"]);

export function indexResearchAllowed(plan: PlanKey) {
  return canAccessAssetClass(plan, "index");
}

export function pythonResearchAllowed(plan: PlanKey, symbol: string) {
  return canAccessAssetClass(plan, etfSymbols.has(symbol) ? "etf" : "equity");
}

export function localSavedSourcesAllowed(
  env: Record<string, string | undefined>,
) {
  return env.NODE_ENV === "development" && !env.VERCEL && !env.NETLIFY;
}
