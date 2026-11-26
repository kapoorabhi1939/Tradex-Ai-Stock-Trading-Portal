import "server-only";
import { requireUser } from "./auth";
import { requireLiveAdmin } from "./admin-live";
import { repositoryError } from "./editorial";
import type { SupportRepository, SupportTicket } from "./support";
export async function supportRepository(
  admin = false,
): Promise<SupportRepository> {
  const { db, user } = admin ? await requireLiveAdmin() : await requireUser();
  return {
    async list() {
      let query = db
        .from("support_tickets")
        .select("id,owner_id,subject,category,status,priority,created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (!admin) query = query.eq("owner_id", user.id);
      const tickets = await query;
      if (tickets.error)
        return { data: [], error: repositoryError(tickets.error.code) };
      if (!tickets.data?.length) return { data: [], error: null };
      const messages = await db
        .from("support_messages")
        .select("id,ticket_id,author_role,body,created_at")
        .in(
          "ticket_id",
          tickets.data.map((t) => t.id),
        )
        .order("created_at")
        .limit(2000);
      if (messages.error)
        return { data: [], error: repositoryError(messages.error.code) };
      const data: SupportTicket[] = tickets.data.map((t) => ({
        id: t.id,
        owner: t.owner_id,
        subject: t.subject,
        category: t.category,
        status: t.status,
        priority: t.priority,
        created: t.created_at,
        messages: (messages.data ?? [])
          .filter((m) => m.ticket_id === t.id)
          .map((m) => ({
            id: m.id,
            author: m.author_role,
            body: m.body,
            date: m.created_at,
          })),
      }));
      return { data, error: null };
    },
  };
}
