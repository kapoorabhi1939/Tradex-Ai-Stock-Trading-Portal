import "server-only";
import { requireUser } from "./auth";
import { requireLiveAdmin } from "./admin-live";
import { normalizeCall } from "./daily-calls";

const fields =
  "id,symbol,title,direction,entry_price_low,entry_price_high,target_price,secondary_target_price,stop_loss,confidence,notes,status,published,created_at,updated_at";
export async function getDailyCalls(admin = false) {
  const { db } = admin ? await requireLiveAdmin() : await requireUser();
  let query = db
    .from("daily_calls")
    .select(fields)
    .order("created_at", { ascending: false });
  if (!admin) query = query.eq("published", true);
  const result = await query.limit(200);
  if (result.error)
    return {
      calls: [],
      error:
        result.error.code === "PGRST205" || result.error.code === "42P01"
          ? "Daily Calls is awaiting database setup. Apply the admin roles / Daily Calls migration to your development database."
          : "Daily Calls could not be loaded. Please retry shortly.",
    };
  return { calls: (result.data ?? []).map(normalizeCall), error: null };
}
