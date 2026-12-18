"use server";
import { revalidatePath } from "next/cache";
import { requireLiveAdmin } from "@/lib/admin-live";
import { PLAN_KEYS, type PlanKey } from "@/lib/membership/types";

export async function setMembershipPlan(formData: FormData) {
  const userId = String(formData.get("user_id") ?? "");
  const requested = String(formData.get("plan") ?? "") as PlanKey;
  if (!/^[0-9a-f-]{36}$/i.test(userId) || !PLAN_KEYS.includes(requested)) {
    throw new Error("Invalid membership update.");
  }
  const { db } = await requireLiveAdmin();
  const result = await db.rpc("admin_set_membership", {
    target_user: userId,
    requested_plan: requested,
  });
  if (result.error) throw new Error("The membership update was rejected.");
  revalidatePath("/admin", "layout");
}
