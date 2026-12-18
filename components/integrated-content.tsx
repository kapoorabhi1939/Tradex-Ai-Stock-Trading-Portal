import Link from "next/link";
import { Panel, EmptyState, SignalBadge } from "./ui";
import type { EditorialEntry } from "@/lib/editorial";
export function SetupNotice({ error }: { error: string }) {
  return (
    <Panel>
      <p className="eyebrow">Currently unavailable</p>
      <p role="status">{error}</p>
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
