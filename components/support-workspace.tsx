import { ActionForm } from "./action-form";
import { manageSupport } from "@/app/actions/support";
import { PageHeading, Panel, EmptyState } from "./ui";
import { SetupNotice } from "./integrated-content";
import { supportRepository } from "@/lib/support-server";
import { ticketCategories } from "@/lib/support";
import Link from "next/link";
export async function SupportWorkspace({
  admin = false,
  selected,
  filter = "all",
}: {
  admin?: boolean;
  selected?: string;
  filter?: string;
}) {
  const repository = await supportRepository(admin),
    result = await repository.list();
  const route = admin ? "/admin/support" : "/support";
  const ticket = result.data.find((t) => t.id === selected);
  const queue = result.data.filter(
    (t) => filter === "all" || t.status === filter,
  );
  return (
    <>
      <PageHeading
        eyebrow={admin ? "ADMIN / SUPPORT" : "HELP & SUPPORT"}
        title={admin ? "Support ticket queue." : "A clear conversation."}
        description={
          admin
            ? "Reply to member tickets, prioritize requests and resolve conversations."
            : "Create a private support request and follow its status. Never include passwords or API keys."
        }
      />
      {result.error ? (
        <>
          <SetupNotice error={admin ? result.error : "We couldn’t load your tickets. Please try again shortly."} />
        </>
      ) : (
        <>
          {!admin && (
            <Panel>
              <h2>Create a support ticket</h2>
              <ActionForm
                action={manageSupport}
                label="Create ticket"
                className="support-form"
              >
                <input type="hidden" name="operation" value="create" />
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
                    minLength={3}
                    maxLength={120}
                    required
                  />
                </label>
                <label>
                  Description
                  <textarea
                    name="description"
                    rows={3}
                    minLength={10}
                    maxLength={3000}
                    required
                  />
                </label>
              </ActionForm>
            </Panel>
          )}
          <div className="support-layout">
            <Panel>
              <h2>{admin ? "Ticket queue" : "Your tickets"}</h2>
              <nav
                className="preview-controls"
                aria-label="Ticket status filter"
              >
                {["all", "open", "waiting", "resolved"].map((s) => (
                  <Link
                    aria-current={filter === s ? "page" : undefined}
                    className="button secondary small-button"
                    key={s}
                    href={route + "?status=" + s}
                  >
                    {s === "waiting" ? "Awaiting member" : s}
                  </Link>
                ))}
              </nav>
              <div className="ticket-queue">
                {queue.map((t) => (
                  <Link
                    key={t.id}
                    href={
                      route +
                      "?status=" +
                      encodeURIComponent(filter) +
                      "&ticket=" +
                      t.id
                    }
                  >
                    <strong>{t.subject}</strong>
                    <span>
                      {t.category} · {t.status} · {t.priority} priority
                    </span>
                  </Link>
                ))}
              </div>
              {!queue.length && (
                <EmptyState title="No tickets in this status">
                  Your saved conversations will appear here.
                </EmptyState>
              )}
            </Panel>
            <Panel>
              {ticket ? (
                <>
                  <h2>{ticket.subject}</h2>
                  <p>
                    {ticket.status} · {ticket.priority} priority
                  </p>
                  {admin && (
                    <ActionForm
                      key={ticket.id + ticket.status + ticket.priority}
                      action={manageSupport}
                      label="Update ticket"
                      className="support-form"
                    >
                      <input type="hidden" name="operation" value="settings" />
                      <input type="hidden" name="id" value={ticket.id} />
                      <label>
                        Priority
                        <select name="priority" defaultValue={ticket.priority}>
                          {["Low", "Normal", "High"].map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Status
                        <select name="status" defaultValue={ticket.status}>
                          {["open", "waiting", "resolved"].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                    </ActionForm>
                  )}
                  <ol className="ticket-conversation">
                    {ticket.messages.map((m) => (
                      <li key={m.id} className={m.author}>
                        <strong>
                          {m.author === "admin" ? "Support team" : "Member"}
                        </strong>
                        <small>
                          {new Date(m.date).toLocaleString("en-US")}
                        </small>
                        <p>{m.body}</p>
                      </li>
                    ))}
                  </ol>
                  <ActionForm
                    action={manageSupport}
                    label={
                      ticket.status === "resolved"
                        ? "Reply and reopen"
                        : "Send reply"
                    }
                    className="support-form"
                  >
                    <input type="hidden" name="operation" value="reply" />
                    <input type="hidden" name="id" value={ticket.id} />
                    <label>
                      Reply
                      <textarea
                        name="reply"
                        minLength={2}
                        maxLength={3000}
                        required
                        rows={3}
                      />
                    </label>
                  </ActionForm>
                </>
              ) : (
                <EmptyState title="Choose a ticket">
                  Open a conversation to see replies and its current status.
                </EmptyState>
              )}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
