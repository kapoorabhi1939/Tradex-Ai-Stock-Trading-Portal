import "server-only";
import { internalUserAllowed, validInternalPreview } from "./internal-testing";
import { createClient } from "./supabase/server";
import { supabaseConfigured } from "./supabase/config";
import { hostedResearchConfigured, hostedMarketExecutionAllowed, hostedResearchRequestAllowed } from "./hosted-research-policy";
import { hostedResearchAccountAllowed } from "./hosted-research-server";

export async function researchUser() {
  if (!supabaseConfigured()) return null;
  const db = await createClient();
  const { data, error } = await db.auth.getUser();
  return error || !data.user || !internalUserAllowed(data.user.id)
    ? null
    : data.user;
}
export { privatePost } from "./research-policy";
export async function researchToolAccountAllowed(request: Request, userId: string) {
  if (process.env.TRADEX_RESEARCH_RUNTIME !== "self-hosted") return true;
  return hostedResearchRequestAllowed(request) && await hostedResearchAccountAllowed(userId);
}
export function researchProductionReady(kind: "index" | "python", source?: string) {
  if (process.env.TRADEX_RESEARCH_RUNTIME === "self-hosted")
    return hostedResearchConfigured() && process.env[kind === "python" ? "TRADEX_PYTHON_ENABLED" : "TRADEX_INDEX_FORECAST_ENABLED"] === "true" &&
      (source === "fixture" || (source === "live" && hostedMarketExecutionAllowed()));
  return (
    (kind === "python" &&
      validInternalPreview() &&
      process.env.TRADEX_PYTHON_ENABLED === "true") ||
    process.env.NODE_ENV !== "production" ||
    (process.env.TRADEX_MARKET_DISPLAY_APPROVED === "true" &&
      process.env[
        kind === "index"
          ? "TRADEX_INDEX_FORECAST_ENABLED"
          : "TRADEX_PYTHON_ENABLED"
      ] === "true")
  );
}
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
