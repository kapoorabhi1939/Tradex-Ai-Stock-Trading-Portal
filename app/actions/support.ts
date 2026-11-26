"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { requireLiveAdmin } from "@/lib/admin-live";
import { ticketFields, ticketSettings, replyBody } from "@/lib/support";
import { idField } from "@/lib/validation";
import type { FormState } from "./auth";
export async function manageSupport(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const operation = form.get("operation");
  const { db } =
    operation === "settings" ? await requireLiveAdmin() : await requireUser();
  try {
    let result;
    if (operation === "create") {
      const fields = ticketFields(
        String(form.get("subject") ?? ""),
        String(form.get("description") ?? ""),
        String(form.get("category") ?? ""),
      );
      result = await db.rpc("tradex_create_support_ticket", {
        requested_subject: fields.subject,
        requested_category: fields.category,
        requested_body: fields.description,
      });
    } else if (operation === "reply")
      result = await db.rpc("tradex_reply_support_ticket", {
        requested_ticket: idField(form),
        requested_body: replyBody(form),
      });
    else if (operation === "settings") {
      const values = ticketSettings(form);
      result = await db.rpc("tradex_update_support_ticket", {
        requested_ticket: idField(form),
        requested_status: values.status,
        requested_priority: values.priority,
      });
    } else throw new Error("Invalid support operation.");
    if (result.error)
      return {
        error:
          "The ticket could not be saved. Check setup, ownership and permissions.",
      };
    revalidatePath("/support");
    revalidatePath("/admin/support");
    return {
      success:
        operation === "create"
          ? "Ticket created. Open it from your ticket list."
          : "Ticket updated.",
    };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Check the ticket details.",
    };
  }
}
