import { trustedForecastOrigin } from "./security-config";
import "server-only";
import { createClient } from "@supabase/supabase-js";
import type {
  ForecastSecurityStore,
  SecureRequest,
  Reservation,
} from "./secure-generation";
export function createForecastSecurityStore(): ForecastSecurityStore | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (
    !url ||
    !trustedForecastOrigin(url) ||
    !key ||
    process.env.TRADEX_DEMO_DEPLOYMENT === "isolated"
  )
    return null;
  const db = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  async function rpc<T>(
    name: string,
    args: Record<string, unknown>,
  ): Promise<T> {
    const r = await db.rpc(name, args);
    if (r.error) throw Error("Secure AI database operation unavailable");
    return r.data as T;
  }
  const identity = (r: SecureRequest) => ({
    target_user: r.userId,
    reservation: r.requestId,
  });
  return {
    reserve: (r) =>
      rpc<Reservation>("tradex_ai_reserve", {
        target_user: r.userId,
        request_id: r.requestId,
        requested_symbol: r.symbol,
        requested_provider: r.provider,
        requested_model: r.model,
        snapshot_at: r.snapshotAt,
        development_override: r.developmentOverride,
      }),
    start: (r) =>
      rpc<boolean>("tradex_ai_start", {
        ...identity(r),
        development_override: r.developmentOverride,
      }),
    complete: (r, receipt, forecast) =>
      rpc<boolean>("tradex_ai_complete", {
        ...identity(r),
        provider_receipt: receipt,
        forecast_payload: forecast,
      }),
    fail: async (r, disposition) => {
      await rpc("tradex_ai_fail", { ...identity(r), disposition });
    },
    usage: (userId) => rpc("tradex_ai_budget_status", { target_user: userId }),
  };
}
