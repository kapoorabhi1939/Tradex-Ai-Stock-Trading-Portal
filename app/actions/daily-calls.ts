"use server";
import { revalidatePath } from "next/cache";
import { requireLiveAdmin } from "@/lib/admin-live";
import {
  callFields,
  callMutation,
  callStatuses,
  type CallStatus,
} from "@/lib/daily-calls";
import type { FormState } from "./auth";

export async function manageDailyCall(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  // Authenticate outside the catch so redirects keep their framework semantics.
  const { db, user } = await requireLiveAdmin();
  try {
    const { id, operation } = callMutation(form);
    let query;
    if (operation === "delete")
      query = db.from("daily_calls").delete().eq("id", id!);
    else if (operation === "publish") {
      const value = form.get("published");
      if (value !== "true" && value !== "false")
        return { error: "Invalid publication setting." };
      query = db
        .from("daily_calls")
        .update({ published: value === "true" })
        .eq("id", id!);
    } else if (operation === "status") {
      const status = form.get("status") as CallStatus;
      if (!callStatuses.includes(status))
        return { error: "Invalid call status." };
      query = db.from("daily_calls").update({ status }).eq("id", id!);
    } else {
      const values = callFields(form);
      query = id
        ? db.from("daily_calls").update(values).eq("id", id)
        : db.from("daily_calls").insert({ ...values, created_by: user.id });
    }
    const result = await query.select("id").single();
    if (result.error || !result.data)
      return {
        error:
          "The call could not be saved. Check database setup, permissions and try again.",
      };
    revalidatePath("/admin/daily-calls");
    revalidatePath("/calls");
    return {
      success: operation === "delete" ? "Call deleted." : "Call saved.",
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Invalid call details.",
    };
  }
}
