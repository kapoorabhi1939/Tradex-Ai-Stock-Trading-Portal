import type {
  SupportTicket,
  TicketStatus,
  TicketPriority,
} from "./demo-preview/support";
import type { RepositoryResult } from "./editorial";
export type { SupportTicket, TicketStatus, TicketPriority };
export { ticketCategories, ticketFields } from "./demo-preview/support";
export interface SupportRepository {
  list(): Promise<RepositoryResult<SupportTicket[]>>;
}
export function ticketSettings(form: FormData) {
  const status = form.get("status") as TicketStatus,
    priority = form.get("priority") as TicketPriority;
  if (
    !["open", "waiting", "resolved"].includes(status) ||
    !["Low", "Normal", "High"].includes(priority)
  )
    throw new Error("Select a valid status and priority.");
  return { status, priority };
}
export function replyBody(form: FormData) {
  const value = form.get("reply");
  if (
    typeof value !== "string" ||
    value.trim().length < 2 ||
    value.trim().length > 3000
  )
    throw new Error("Enter a reply of 2–3,000 characters.");
  return value.trim();
}
