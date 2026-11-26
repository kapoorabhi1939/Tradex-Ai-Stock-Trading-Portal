"use server";
import { revalidatePath } from "next/cache";
import { requireLiveAdmin } from "@/lib/admin-live";
import { editorialFields, contentKind } from "@/lib/editorial";
import { idField } from "@/lib/validation";
import type { FormState } from "./auth";
export async function saveEditorial(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const { db, user } = await requireLiveAdmin();
  try {
    const kind = contentKind(form.get("kind")),
      operation = form.get("operation");
    let query;
    if (operation === "delete")
      query = db
        .from("editorial_entries")
        .delete()
        .eq("id", idField(form))
        .eq("kind", kind);
    else if (operation === "publish") {
      if (!["true", "false"].includes(String(form.get("published"))))
        throw new Error("Invalid publication value.");
      query = db
        .from("editorial_entries")
        .update({ published: form.get("published") === "true" })
        .eq("id", idField(form))
        .eq("kind", kind);
    } else if (operation === "save") {
      const values = editorialFields(form);
      query = form.get("id")
        ? db
            .from("editorial_entries")
            .update(values)
            .eq("id", idField(form))
            .eq("kind", kind)
        : db
            .from("editorial_entries")
            .insert({ ...values, created_by: user.id });
    } else throw new Error("Invalid operation.");
    const result = await query.select("id").single();
    if (result.error || !result.data)
      return {
        error:
          "Content could not be saved. Check database setup and permissions.",
      };
    for (const path of [
      "/insights",
      "/recommendations",
      "/movers",
      "/admin/insights",
      "/admin/recommended-stocks",
      "/admin/gainers-losers",
    ])
      revalidatePath(path);
    return {
      success: operation === "delete" ? "Content deleted." : "Content saved.",
    };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Check the content fields.",
    };
  }
}
