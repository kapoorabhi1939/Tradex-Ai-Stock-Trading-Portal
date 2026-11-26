import Link from "next/link";
import { Panel } from "./ui";
import { money } from "@/lib/format";
import { callStatusLabels, type DailyCall } from "@/lib/daily-calls";

export function DailyCallCard({ call }: { call: DailyCall }) {
  return (
    <Panel className="daily-call-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{call.symbol} · U.S. EQUITY</p>
          <h2>{call.title}</h2>
        </div>
        <span
          className={`signal-badge ${call.direction === "long" ? "bullish" : "bearish"}`}
        >
          {call.direction === "long" ? "Long" : "Short"}
        </span>
      </div>
      <div className="call-meta">
        <span className={`call-status ${call.status}`}>
          {callStatusLabels[call.status]}
        </span>
        <span>
          {new Date(call.created_at).toLocaleDateString("en-US", {
            timeZone: "America/New_York",
            dateStyle: "medium",
          })}
        </span>
        {call.confidence !== null && <span>{call.confidence}% confidence</span>}
      </div>
      <dl className="call-levels">
        <div>
          <dt>Entry range</dt>
          <dd>
            {money(call.entry_price_low)} – {money(call.entry_price_high)}
          </dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd>{money(call.target_price)}</dd>
        </div>
        {call.secondary_target_price !== null && (
          <div>
            <dt>Second target</dt>
            <dd>{money(call.secondary_target_price)}</dd>
          </div>
        )}
        <div>
          <dt>Stop loss</dt>
          <dd>{money(call.stop_loss)}</dd>
        </div>
      </dl>
      {call.notes && <p className="call-notes">{call.notes}</p>}
      <p className="muted">
        Admin-authored trading call · USD · Status updated manually
      </p>
      <Link
        href={`/research/${encodeURIComponent(call.symbol)}`}
        className="text-link"
        prefetch={false}
      >
        Research {call.symbol} →
      </Link>
    </Panel>
  );
}
