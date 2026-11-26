import "server-only";
import { cache } from "react";
import { requireUser } from "./auth";
import type { createClient } from "./supabase/server";

// The database role is authoritative. No email or user_metadata fallback.
export async function hasAdminRole(
  db: Awaited<ReturnType<typeof createClient>>,
) {
  const result = await db.rpc("tradex_is_admin");
  // Missing role RPC must never grant access or break ordinary account login.
  if (result.error && ["PGRST202", "42883"].includes(result.error.code))
    return false;
  if (result.error)
    throw new Error(
      "Admin role lookup failed. Check the Supabase connection and migrations.",
    );
  return result.data === true;
}

export const isCurrentAdmin = cache(async () => {
  const { db } = await requireUser();
  return hasAdminRole(db);
});
