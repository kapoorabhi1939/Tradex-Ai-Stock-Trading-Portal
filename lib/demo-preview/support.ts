export const ticketCategories = [
  "Account",
  "Research",
  "Plans",
  "Technical",
] as const;
export type TicketCategory = (typeof ticketCategories)[number];
export type TicketStatus = "open" | "waiting" | "resolved";
export type TicketPriority = "Low" | "Normal" | "High";
export interface TicketMessage {
  id: string;
  author: "member" | "admin";
  body: string;
  date: string;
}
export interface SupportTicket {
  id: string;
  owner: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  created: string;
  messages: TicketMessage[];
}
// Future server adapters must derive ownership from authentication and enforce RLS.
// This interface only handles isolated browser fixtures, never real tickets.
export interface SupportTicketRepository {
  list(owner?: string): SupportTicket[];
  create(ticket: SupportTicket): void;
  reply(id: string, message: TicketMessage): void;
  update(
    id: string,
    values: { status?: TicketStatus; priority?: TicketPriority },
  ): void;
}
export const DEMO_MEMBER = "demo-member";
export function ticketFields(
  subject: string,
  description: string,
  category: string,
) {
  subject = subject.trim();
  description = description.trim();
  if (subject.length < 3 || subject.length > 120)
    throw new Error("Enter a subject of 3–120 characters.");
  if (description.length < 10 || description.length > 3000)
    throw new Error("Enter a description of 10–3,000 characters.");
  if (!ticketCategories.includes(category as TicketCategory))
    throw new Error("Choose a support category.");
  return { subject, description, category: category as TicketCategory };
}
export function sampleTickets(): SupportTicket[] {
  return [
    {
      id: "sample-support-1",
      owner: DEMO_MEMBER,
      subject: "Sample: understanding a chart timeframe",
      category: "Research",
      priority: "Normal",
      status: "waiting",
      created: "2026-10-10T14:00:00Z",
      messages: [
        {
          id: "sample-message-1",
          author: "member",
          body: "Sample question: how do I explore daily closing prices?",
          date: "2026-10-10T14:00:00Z",
        },
        {
          id: "sample-message-2",
          author: "admin",
          body: "Sample reply: choose a timeframe and use the observation slider or chart tooltip. Indicators use the available history.",
          date: "2026-10-10T15:00:00Z",
        },
      ],
    },
    {
      id: "sample-support-2",
      owner: DEMO_MEMBER,
      subject: "Sample: where can I compare plans?",
      category: "Plans",
      priority: "Low",
      status: "resolved",
      created: "2026-10-09T13:00:00Z",
      messages: [
        {
          id: "sample-message-3",
          author: "member",
          body: "Sample question: where are the Plus benefits listed?",
          date: "2026-10-09T13:00:00Z",
        },
        {
          id: "sample-message-4",
          author: "admin",
          body: "Sample reply: Pricing lists the configured plans. No payment is collected by this preview.",
          date: "2026-10-09T14:00:00Z",
        },
      ],
    },
    {
      id: "sample-support-3",
      owner: "sample-persona-2",
      subject: "Sample: investigating a display issue",
      category: "Technical",
      priority: "High",
      status: "open",
      created: "2026-10-11T13:00:00Z",
      messages: [
        {
          id: "sample-message-5",
          author: "member",
          body: "Simulated queue example from a second fictional persona. This is not a real customer ticket.",
          date: "2026-10-11T13:00:00Z",
        },
      ],
    },
  ];
}

export function isSupportTicket(value: unknown): value is SupportTicket {
  if (!value || typeof value !== "object") return false;
  const t = value as SupportTicket;
  return (
    typeof t.id === "string" &&
    typeof t.owner === "string" &&
    typeof t.subject === "string" &&
    ticketCategories.includes(t.category) &&
    ["open", "waiting", "resolved"].includes(t.status) &&
    ["Low", "Normal", "High"].includes(t.priority) &&
    Number.isFinite(Date.parse(t.created)) &&
    Array.isArray(t.messages) &&
    t.messages.every(
      (m) =>
        m &&
        typeof m.id === "string" &&
        ["admin", "member"].includes(m.author) &&
        typeof m.body === "string" &&
        Number.isFinite(Date.parse(m.date)),
    )
  );
}
