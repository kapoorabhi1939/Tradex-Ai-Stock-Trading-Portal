import "server-only";
import { createClient as createWorker } from "@supabase/supabase-js";
import { hasAdminRole } from "./admin";
import { createClient } from "./supabase/server";
import { hostedResearchUserAllowed } from "./hosted-research-policy";
import { researchQuota } from "./hosted-research-quota";

export async function hostedResearchAccountAllowed(userId: string) {
  try { return hostedResearchUserAllowed(userId, await hasAdminRole(await createClient())); }
  catch { return false; }
}
export function createHostedResearchQuota(userId: string, id: string, model: string, symbol: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error("Research quota configuration unavailable.");
  const db = createWorker(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return researchQuota(async (name, args) => {
    const r = await db.rpc(name, args);
    if (r.error) throw Error("Research quota service unavailable. Verify the reviewed research migration.");
    return r.data;
  }, userId, id, model, symbol, new Date().toISOString());
}
