"use client";
import { useState, type FormEvent } from "react";
import { Panel, EmptyState } from "./ui";
import { usePreview, updatePreview } from "@/lib/demo-preview/store";
import {
  DEMO_MEMBER,
  ticketCategories,
  ticketFields,
  type SupportTicketRepository,
  type TicketStatus,
  type TicketPriority,
} from "@/lib/demo-preview/support";

export function DemoSupport({ admin }: { admin: boolean }) {
  const snapshot = usePreview();
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  if (!snapshot) return <p role="status">Loading sample tickets…</p>;
  const repository: SupportTicketRepository = {
    list: (owner) =>
      snapshot.data.tickets.filter((t) => !owner || t.owner === owner),
    create: (ticket) => updatePreview({ type: "create-ticket", ticket }),
    reply: (id, message) =>
      updatePreview({ type: "reply-ticket", id, message }),
    update: (id, values) =>
      updatePreview({ type: "update-ticket", id, ...values }),
  };
  const visible = repository.list(admin ? undefined : DEMO_MEMBER);
  const queue = visible.filter((t) => filter === "all" || t.status === filter);
  const ticket = visible.find((t) => t.id === selected);
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    try {
      const values = ticketFields(
        String(fields.get("subject")),
        String(fields.get("description")),
        String(fields.get("category")),
      );
      const id = crypto.randomUUID(),
        now = new Date().toISOString();
      repository.create({
        id,
        owner: DEMO_MEMBER,
        subject: values.subject,
        category: values.category,
        priority: "Normal",
        status: "open",
        created: now,
        messages: [
          {
            id: crypto.randomUUID(),
            author: "member",
            body: values.description,
            date: now,
          },
        ],
      });
      setSelected(id);
      setFilter("all");
      setError("");
      setNotice("Sample ticket created locally.");
      form.reset();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to create ticket.",
      );
    }
  }
  function reply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ticket) return;
    const form = e.currentTarget,
      body = String(new FormData(form).get("reply") ?? "").trim();
    if (body.length < 2 || body.length > 3000) {
      setError("Enter a reply of 2–3,000 characters.");
      return;
    }
    repository.reply(ticket.id, {
      id: crypto.randomUUID(),
      author: admin ? "admin" : "member",
      body,
      date: new Date().toISOString(),
    });
    form.reset();
    setError("");
    setNotice(
      admin
        ? "Sample reply saved. Awaiting member response."
        : "Sample reply saved. Ticket reopened.",
    );
  }
  return (
    <section className="support-demo">
      <p className="preview-disclosure">
        <strong>SIMULATED SUPPORT.</strong> Browser storage is not secure
        production persistence. Enter sample information only—no passwords,
        account details or personal information. These tickets are not sent to a
        support team.
      </p>
      {notice && (
        <p className="form-message" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="form-message error" role="alert">
          {error}
        </p>
      )}
      {!admin && (
        <Panel>
          <h2>Create a sample ticket</h2>
          <form onSubmit={create} className="support-form">
            <label>
              Category
              <select name="category">
                {ticketCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Subject
              <input
                name="subject"
                required
                minLength={3}
                maxLength={120}
                placeholder="Sample: a question about research"
              />
            </label>
            <label>
              Description
              <textarea
                name="description"
                required
                minLength={10}
                maxLength={3000}
                rows={3}
              />
            </label>
            <button className="button" type="submit">
              Create sample ticket
            </button>
          </form>
        </Panel>
      )}
      <div className="support-layout">
        <Panel>
          <h2>{admin ? "Support ticket queue" : "Your sample tickets"}</h2>
          <label>
            Filter ticket status
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="waiting">Awaiting member</option>
              <option value="resolved">Resolved</option>
            </select>
          </label>
          {!queue.length && (
            <EmptyState title="No tickets in this status">
              Choose another filter or create a sample ticket.
            </EmptyState>
          )}
          <div className="ticket-queue">
            {queue.map((t) => (
              <button
                key={t.id}
                className={selected === t.id ? "selected" : ""}
                onClick={() => {
                  setSelected(t.id);
                  setError("");
                }}
              >
                <strong>{t.subject}</strong>
                <span>
                  {t.category} ·{" "}
                  {t.status === "waiting" ? "Awaiting member" : t.status} ·{" "}
                  {t.priority} priority
                </span>
                <small>
                  {new Date(t.created).toLocaleDateString("en-US", {
                    timeZone: "America/New_York",
                  })}{" "}
                  · SAMPLE
                </small>
              </button>
            ))}
          </div>
        </Panel>
        <Panel>
          {ticket ? (
            <>
              <p className="eyebrow">SAMPLE CONVERSATION</p>
              <h2>{ticket.subject}</h2>
              <p>
                {ticket.category} ·{" "}
                {ticket.status === "waiting"
                  ? "Awaiting member"
                  : ticket.status}{" "}
                · {ticket.priority} priority
              </p>
              {admin && (
                <div className="preview-controls">
                  <label>
                    Ticket priority
                    <select
                      value={ticket.priority}
                      onChange={(e) =>
                        repository.update(ticket.id, {
                          priority: e.target.value as TicketPriority,
                        })
                      }
                    >
                      {["Low", "Normal", "High"].map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Ticket status
                    <select
                      value={ticket.status}
                      onChange={(e) =>
                        repository.update(ticket.id, {
                          status: e.target.value as TicketStatus,
                        })
                      }
                    >
                      <option value="open">Open</option>
                      <option value="waiting">Awaiting member</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </label>
                </div>
              )}
              <ol className="ticket-conversation">
                {ticket.messages.map((m) => (
                  <li key={m.id} className={m.author}>
                    <strong>
                      {m.author === "admin"
                        ? "Sample support"
                        : "Sample member"}
                    </strong>
                    <small>
                      {new Date(m.date).toLocaleString("en-US", {
                        timeZone: "America/New_York",
                      })}{" "}
                      ET
                    </small>
                    <p>{m.body}</p>
                  </li>
                ))}
              </ol>
              <form onSubmit={reply} className="support-form">
                <label>
                  {ticket.status === "resolved"
                    ? "Reply and reopen sample ticket"
                    : "Reply to sample ticket"}
                  <textarea
                    name="reply"
                    required
                    minLength={2}
                    maxLength={3000}
                    rows={3}
                  />
                </label>
                <button className="button">Send sample reply</button>
              </form>
            </>
          ) : (
            <EmptyState title="Choose a sample ticket">
              Open a conversation from the queue to view status and replies.
            </EmptyState>
          )}
        </Panel>
      </div>
    </section>
  );
}
