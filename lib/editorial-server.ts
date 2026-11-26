import "server-only";
import { requireUser } from "./auth";
import { requireLiveAdmin } from "./admin-live";
import {
  repositoryError,
  type EditorialEntry,
  type ContentKind,
  type EditorialRepository,
} from "./editorial";
export async function editorialRepository(
  admin = false,
): Promise<EditorialRepository> {
  const { db } = admin ? await requireLiveAdmin() : await requireUser();
  return {
    async list(kind: ContentKind) {
      let query = db
        .from("editorial_entries")
        .select(
          "id,kind,title,body,symbol,category,outlook,risk,rank,published,premium,created_at,updated_at",
        )
        .eq("kind", kind)
        .order("rank")
        .order("created_at", { ascending: false })
        .limit(100);
      if (!admin) query = query.eq("published", true);
      const result = await query;
      return {
        data: result.error ? [] : ((result.data ?? []) as EditorialEntry[]),
        error: result.error ? repositoryError(result.error.code) : null,
      };
    },
  };
}
