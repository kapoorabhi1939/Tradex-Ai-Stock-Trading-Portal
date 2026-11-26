import Link from "next/link";
import { Panel, EmptyState, SignalBadge } from "./ui";
import type { EditorialEntry, ContentKind } from "@/lib/editorial";
import { seedPreview } from "@/lib/demo-preview/fixtures";
export function SetupNotice({ error }: { error: string }) {
  return (
    <Panel>
      <p className="eyebrow">SETUP REQUIRED / UNAVAILABLE</p>
      <p role="status">{error}</p>
      <p>No account data or shared sample content has been changed.</p>
    </Panel>
  );
}
export function EditorialCards({ entries }: { entries: EditorialEntry[] }) {
  return entries.length ? (
    <div className="insights-grid">
      {entries.map((entry) => (
        <Panel key={entry.id} className="integrated-card">
          <p className="eyebrow">
            {entry.category}
            {entry.premium ? " · PREMIUM" : ""}
          </p>
          <h2>{entry.title}</h2>
          {entry.symbol && (
            <Link
              className="text-link"
              href={"/research/" + encodeURIComponent(entry.symbol)}
            >
              {entry.symbol} research →
            </Link>
          )}
          <p className="editorial-body">{entry.body}</p>
          <div className="preview-controls">
            <SignalBadge signal={entry.outlook} />
            <span>{entry.risk} risk</span>
          </div>
          <small>
            Published editorial ·{" "}
            {new Date(entry.updated_at).toLocaleDateString("en-US")}
          </small>
        </Panel>
      ))}
    </div>
  ) : (
    <Panel>
      <EmptyState title="Nothing published yet">
        Published content available to your membership will appear here.
      </EmptyState>
    </Panel>
  );
}
export function SampleEditorial({ kind }: { kind: ContentKind }) {
  const sample = seedPreview();
  const entries =
    kind === "insight"
      ? sample.insights
          .filter((e) => e.published)
          .slice(0, 2)
          .map((e) => ({
            title: e.title,
            body: e.description,
            symbol: e.related,
          }))
      : kind === "recommendation"
        ? sample.recommendations
            .filter((e) => e.published)
            .slice(0, 2)
            .map((e) => ({
              title: e.symbol + " · " + e.company,
              body: e.explanation,
              symbol: e.symbol,
            }))
        : [];
  return entries.length ? (
    <details className="sample-content">
      <summary>View read-only sample layout</summary>
      <p className="preview-disclosure">
        <strong>SIMULATED EXAMPLES.</strong> These are static interface
        examples, not published recommendations, account records or historical
        performance.
      </p>
      <div className="insights-grid">
        {entries.map((e) => (
          <Panel key={e.title}>
            <p className="eyebrow">SAMPLE · NOT LIVE</p>
            <h3>{e.title}</h3>
            <p>{e.symbol}</p>
            <p>{e.body}</p>
          </Panel>
        ))}
      </div>
    </details>
  ) : null;
}

export function SampleSupport() {
  const ticket = seedPreview().tickets[0];
  return (
    <details className="sample-content">
      <summary>View a read-only support example</summary>
      <p className="preview-disclosure">
        <strong>SIMULATED EXAMPLE.</strong> This fictional conversation is not
        an account record or a submitted support request. Creating and replying
        require database setup.
      </p>
      <Panel>
        <p className="eyebrow">SAMPLE · {ticket.status}</p>
        <h3>{ticket.subject}</h3>
        <ol className="ticket-conversation">
          {ticket.messages.map((m) => (
            <li key={m.id} className={m.author}>
              <strong>
                {m.author === "admin" ? "Sample support" : "Sample member"}
              </strong>
              <p>{m.body}</p>
            </li>
          ))}
        </ol>
      </Panel>
    </details>
  );
}
