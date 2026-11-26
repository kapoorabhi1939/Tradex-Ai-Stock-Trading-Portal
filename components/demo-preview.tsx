"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { demoHref, type DemoSection } from "@/lib/demo-preview/navigation";
import { DemoPlans } from "./demo-plans";
import { DemoLoginNotifications } from "./demo-login-notifications";
import { BrandTagline } from "./brand-tagline";
import { DemoSupport } from "./demo-support";
import { DemoUpgrade } from "./demo-upgrade";
import { PriceChart } from "./charts";
import { ForecastComparison } from "./forecast-comparison";
import { demoResearch } from "@/lib/demo-preview/research";
import { useRef, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  BarChart3,
  ClipboardList,
  CreditCard,
  FileText,
  Gauge,
  RotateCcw,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Brand,
  Panel,
  PageHeading,
  SectionTitle,
  EmptyState,
  Stat,
  SignalBadge,
} from "./ui";
import { money, percent } from "@/lib/format";
import { callFields, callStatuses, callStatusLabels } from "@/lib/daily-calls";
import {
  memberContent,
  type PreviewCall,
  type PreviewInsight,
  type PreviewMover,
} from "@/lib/demo-preview/model";
import {
  usePreview,
  updatePreview,
  resetPreview,
} from "@/lib/demo-preview/store";

const sections = [
  ["overview", "Overview", Gauge],
  ["calls", "Daily Calls", ClipboardList],
  ["insights", "Market Insights", FileText],
  ["recommendations", "Recommended Stocks", TrendingUp],
  ["movers", "Top Gainers / Losers", BarChart3],
  ["support", "Help & Support", FileText],
  ["research", "Stock Research", BarChart3],
  ["plans", "Plans & Membership", CreditCard],
  ["notifications", "Login Notifications", Activity],
  ["users", "Users", Users],
  ["payments", "Payments", CreditCard],
] as const;
type Section = DemoSection;
const titles: Record<Section, [string, string]> = {
  overview: [
    "A clearer view of the next move.",
    "A populated preview of editorial research, trading calls and market context.",
  ],
  calls: [
    "Daily trading calls.",
    "Plan the entry. Define the risk. Follow the outcome.",
  ],
  insights: [
    "Market context, thoughtfully curated.",
    "Editorial observations that connect technical evidence with the bigger picture.",
  ],
  recommendations: [
    "The research shortlist.",
    "A ranked sample watchlist with outlook, risk and a clear rationale.",
  ],
  movers: [
    "Where the market is moving.",
    "Illustrative gainers and losers. Every price and percentage below is simulated.",
  ],
  support: [
    "Help, with a clear conversation.",
    "SIMULATED tickets stored only in this browser. No real support request is submitted.",
  ],
  research: [
    "Explore price history.",
    "Explore a sample instrument using the existing research chart. Simulated context, no provider requests.",
  ],
  plans: [
    "Choose your research depth.",
    "Configured plans, simulated membership. No real subscription is changed.",
  ],
  notifications: [
    "Know when a session begins.",
    "Simulated login events and email / WhatsApp notification states.",
  ],
  users: [
    "Users are outside this simulation.",
    "No real or fabricated user accounts are included in this preview.",
  ],
  payments: [
    "Payments are outside this simulation.",
    "No transactions, billing events or payment records are created by this preview.",
  ],
};
const date = (value: string) =>
  new Date(
    value.length === 10 ? value + "T12:00:00Z" : value,
  ).toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    dateStyle: "medium",
  });

function MiniChart({ mover }: { mover: PreviewMover }) {
  const min = Math.min(...mover.history),
    max = Math.max(...mover.history),
    spread = max - min || 1;
  const points = mover.history
    .map(
      (p, i) =>
        `${(i / (mover.history.length - 1)) * 140},${38 - ((p - min) / spread) * 32}`,
    )
    .join(" ");
  return (
    <svg
      viewBox="0 0 140 44"
      className="preview-sparkline"
      role="img"
      aria-label={mover.symbol + " simulated seven-session performance"}
    >
      <polyline
        points={points}
        fill="none"
        stroke={mover.change >= 0 ? "var(--positive)" : "var(--negative)"}
        strokeWidth="2.5"
      />
    </svg>
  );
}
function CallCard({
  call,
  admin,
  onEdit,
  onDelete,
}: {
  call: PreviewCall;
  admin: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Panel className="preview-call">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {call.symbol} · {call.company}
          </p>
          <h2>{call.title}</h2>
        </div>
        <SignalBadge
          signal={call.direction === "long" ? "bullish" : "bearish"}
        />
      </div>
      <div className="call-meta">
        <span className={`call-status ${call.status}`}>
          {callStatusLabels[call.status]}
        </span>
        {admin && (
          <span
            className={`preview-visibility ${call.published ? "published" : "draft"}`}
          >
            {call.published ? "Published" : "Draft · Unpublished"}
          </span>
        )}
        <span>{date(call.created_at)}</span>
        <span>{call.direction === "long" ? "Long" : "Short"} · USD</span>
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
        <div>
          <dt>Stop loss</dt>
          <dd>{money(call.stop_loss)}</dd>
        </div>
        <div>
          <dt>Analyst confidence · sample</dt>
          <dd>{call.confidence === null ? "—" : call.confidence + "%"}</dd>
        </div>
        {call.secondary_target_price !== null && (
          <div>
            <dt>Second target</dt>
            <dd>{money(call.secondary_target_price)}</dd>
          </div>
        )}
      </dl>
      <p className="call-notes">{call.notes}</p>
      <p className="preview-caption">
        SIMULATED CALL · Manually managed sample status
      </p>
      {admin && (
        <div className="preview-controls">
          <button className="button secondary" onClick={onEdit}>
            Edit {call.symbol}
          </button>
          <button
            className="button secondary"
            onClick={() =>
              updatePreview({
                type: "publish-call",
                id: call.id,
                published: !call.published,
              })
            }
          >
            {call.published ? "Unpublish" : "Publish"} {call.symbol}
          </button>
          <label>
            Status for {call.symbol}
            <select
              aria-label={"Status for " + call.symbol}
              value={call.status}
              onChange={(e) =>
                updatePreview({
                  type: "status-call",
                  id: call.id,
                  status: e.target.value as PreviewCall["status"],
                })
              }
            >
              {callStatuses.map((s) => (
                <option key={s} value={s}>
                  {callStatusLabels[s]}
                </option>
              ))}
            </select>
          </label>
          <button className="preview-danger" onClick={onDelete}>
            Delete {call.symbol}
          </button>
        </div>
      )}
    </Panel>
  );
}
function CallForm({
  call,
  onClose,
  onSave,
}: {
  call: PreviewCall | null;
  onClose: () => void;
  onSave: (call: PreviewCall) => void;
}) {
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const fields = callFields(form),
        company = String(form.get("company") ?? "").trim();
      if (!company || company.length > 100)
        throw new Error("Enter a company name (up to 100 characters).");
      const now = new Date().toISOString();
      onSave({
        ...fields,
        direction: fields.direction as PreviewCall["direction"],
        company,
        id: call?.id ?? crypto.randomUUID(),
        created_at: call?.created_at ?? now,
        updated_at: now,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check your call details.");
    }
  }
  return (
    <Panel className="preview-editor">
      <SectionTitle
        title={call ? "Edit sample call" : "Create a sample call"}
        sub="Saved only in this browser. No orders, database records or real trades."
      />
      <form onSubmit={submit} className="call-form">
        <div className="call-form-grid">
          <label>
            Ticker
            <input
              autoFocus
              name="symbol"
              defaultValue={call?.symbol}
              required
              maxLength={15}
              placeholder="NVDA"
            />
          </label>
          <label>
            Company
            <input
              name="company"
              defaultValue={call?.company}
              required
              maxLength={100}
              placeholder="NVIDIA"
            />
          </label>
          <label className="call-form-wide">
            Call title
            <input
              name="title"
              defaultValue={call?.title}
              required
              maxLength={120}
            />
          </label>
          <label>
            Direction
            <select name="direction" defaultValue={call?.direction ?? "long"}>
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </label>
          <label>
            Call status
            <select name="status" defaultValue={call?.status ?? "active"}>
              {callStatuses.map((s) => (
                <option key={s} value={s}>
                  {callStatusLabels[s]}
                </option>
              ))}
            </select>
          </label>
          {(
            [
              "entry_price_low",
              "entry_price_high",
              "target_price",
              "stop_loss",
              "secondary_target_price",
            ] as const
          ).map((name) => (
            <label key={name}>
              {
                (
                  {
                    entry_price_low: "Entry low",
                    entry_price_high: "Entry high",
                    target_price: "Target price",
                    stop_loss: "Stop loss",
                    secondary_target_price: "Second target (optional)",
                  } as const
                )[name]
              }{" "}
              · USD
              <input
                type="number"
                name={name}
                min="0.000001"
                max="1000000"
                step="0.000001"
                required={name !== "secondary_target_price"}
                defaultValue={call?.[name] ?? ""}
              />
            </label>
          ))}
          <label>
            Confidence % (optional)
            <input
              name="confidence"
              type="number"
              min={0}
              max={100}
              step={1}
              defaultValue={call?.confidence ?? ""}
            />
          </label>
          <label className="call-form-wide">
            Notes / reasoning
            <textarea
              name="notes"
              maxLength={5000}
              rows={3}
              defaultValue={call?.notes ?? ""}
            />
          </label>
        </div>
        <label className="checkbox-label">
          <input
            type="checkbox"
            name="published"
            defaultChecked={call?.published ?? false}
          />
          Publish in Member Preview
        </label>
        <p className="muted">
          Long targets sit above the entry range; stops below it. Short setups
          reverse those levels. Leave publication unchecked to save a draft.
        </p>
        {error && (
          <p className="form-message error" role="alert">
            {error}
          </p>
        )}
        <div className="preview-controls">
          <button className="button" type="submit">
            Save sample call
          </button>
          <button className="button secondary" type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Panel>
  );
}
function InsightForm({
  insight,
  onClose,
  onSave,
}: {
  insight: PreviewInsight | null;
  onClose: () => void;
  onSave: (insight: PreviewInsight) => void;
}) {
  const [error, setError] = useState("");
  return (
    <Panel className="preview-editor">
      <SectionTitle
        title={insight ? "Edit sample insight" : "Create a sample insight"}
        sub="Editorial preview content — never a live market claim."
      />
      <form
        className="call-form"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const title = String(form.get("title") ?? "").trim(),
            description = String(form.get("description") ?? "").trim(),
            related = String(form.get("related") ?? "").trim(),
            category = String(form.get("category") ?? "").trim(),
            day = String(form.get("date") ?? "");
          if (
            !title ||
            title.length > 120 ||
            !description ||
            description.length > 3000 ||
            !related ||
            related.length > 100 ||
            !category ||
            !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
            !Number.isFinite(Date.parse(day))
          ) {
            setError("Complete the insight fields with a valid date.");
            return;
          }
          onSave({
            id: insight?.id ?? crypto.randomUUID(),
            title,
            description,
            related,
            category,
            date: day,
            published: form.get("published") === "on",
          });
        }}
      >
        <div className="call-form-grid">
          <label className="call-form-wide">
            Insight title
            <input
              autoFocus
              name="title"
              maxLength={120}
              defaultValue={insight?.title}
              required
            />
          </label>
          <label>
            Related stock / sector
            <input
              name="related"
              maxLength={100}
              defaultValue={insight?.related}
              required
            />
          </label>
          <label>
            Category
            <select
              name="category"
              defaultValue={insight?.category ?? "Technical outlook"}
            >
              {[
                "Technical outlook",
                "Momentum",
                "Sector strength",
                "Volatility warning",
                "Trend commentary",
                "Stock research",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              name="date"
              type="date"
              defaultValue={
                insight?.date ?? new Date().toISOString().slice(0, 10)
              }
              required
            />
          </label>
          <label className="call-form-wide">
            Description
            <textarea
              name="description"
              maxLength={3000}
              rows={4}
              defaultValue={insight?.description}
              required
            />
          </label>
        </div>
        <label className="checkbox-label">
          <input
            name="published"
            type="checkbox"
            defaultChecked={insight?.published ?? false}
          />
          Publish in Member Preview
        </label>
        {error && (
          <p className="form-message error" role="alert">
            {error}
          </p>
        )}
        <div className="preview-controls">
          <button type="submit" className="button">
            Save sample insight
          </button>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Panel>
  );
}
export function DemoPreview({
  mode,
  initialSection = "overview",
}: {
  mode: "admin" | "member";
  initialSection?: Section;
}) {
  const snapshot = usePreview(),
    admin = mode === "admin";
  const router = useRouter();
  const section = initialSection;
  const [callEditor, setCallEditor] = useState<PreviewCall | null | undefined>(
      undefined,
    ),
    [insightEditor, setInsightEditor] = useState<
      PreviewInsight | null | undefined
    >(undefined),
    [notice, setNotice] = useState("");
  const mainRef = useRef<HTMLElement>(null);
  const state = snapshot?.data,
    content = state ? (admin ? state : memberContent(state)) : null;
  function navigate(next: Section) {
    router.push(demoHref(mode, next));
    setCallEditor(undefined);
    setInsightEditor(undefined);
    setNotice("");
    mainRef.current?.focus();
    window.scrollTo({ top: 0 });
  }
  function editCall(call: PreviewCall | null) {
    setCallEditor(call);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function editInsight(insight: PreviewInsight | null) {
    setInsightEditor(insight);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return (
    <div className="admin-shell preview-shell">
      <aside className="admin-sidebar preview-sidebar">
        <Brand href={demoHref(mode)} />
        <p className="eyebrow">{admin ? "ADMIN" : "MEMBER"} PREVIEW</p>
        <nav aria-label="Preview navigation">
          {sections
            .filter(
              ([id]) =>
                admin || !["users", "payments", "notifications"].includes(id),
            )
            .map(([id, label, Icon]) => (
              <Link
                key={id}
                href={demoHref(mode, id)}
                prefetch={false}
                className={section === id ? "active" : ""}
                aria-current={section === id ? "page" : undefined}
              >
                <Icon size={17} />
                {id === "support" && admin ? "Support Tickets" : label}
              </Link>
            ))}
        </nav>
        <div className="preview-sidebar-note">
          <Activity size={20} />
          <strong>Practice the workflow.</strong>
          <p>No database. No live prices. All content is simulated.</p>
        </div>
      </aside>
      <div className="preview-main">
        <header className="preview-topbar">
          <div>
            <span className="preview-demo-label">DEMO / SIMULATED</span>
            <span className="muted">This browser only · USD</span>
          </div>
          <div className="preview-mode-switch" aria-label="Preview mode">
            <Link
              href={demoHref("admin", section)}
              prefetch={false}
              aria-current={admin ? "page" : undefined}
            >
              Admin Preview
            </Link>
            <Link
              href={demoHref("member", section)}
              prefetch={false}
              aria-current={!admin ? "page" : undefined}
            >
              Member Preview
            </Link>
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          ref={mainRef}
          className="admin-content preview-content"
        >
          <PageHeading
            eyebrow={
              admin
                ? "PREVIEW / EDITORIAL OPERATIONS"
                : "PREVIEW / YOUR MARKET WORKSPACE"
            }
            title={titles[section][0]}
            description={titles[section][1]}
          >
            {admin && (
              <button
                className="button secondary"
                onClick={() => {
                  if (
                    window.confirm(
                      "Reset all local demo changes to the original sample content?",
                    )
                  ) {
                    resetPreview();
                    setCallEditor(undefined);
                    setInsightEditor(undefined);
                    setNotice("Original demo data restored.");
                  }
                }}
              >
                <RotateCcw size={15} />
                Reset Demo Data
              </button>
            )}
          </PageHeading>
          <p className="preview-disclosure">
            <strong>Simulation only.</strong> Prices, outcomes, commentary and
            confidence are illustrative. Nothing here is a live quote, AI
            forecast, user account, payment or investment recommendation.
          </p>
          {notice && (
            <p className="form-message success" role="status">
              {notice}
            </p>
          )}
          {state && !admin && (
            <div className="preview-plan-switch">
              <label>
                Demo membership
                <select
                  aria-label="Demo membership"
                  value={state.demoPlan}
                  onChange={(e) =>
                    updatePreview({
                      type: "demo-plan",
                      plan: e.target.value as "free" | "plus",
                    })
                  }
                >
                  <option value="free">Free (simulated)</option>
                  <option value="plus">Plus (simulated)</option>
                </select>
              </label>
              <span>No real subscription change. Reset restores Free.</span>
            </div>
          )}
          {snapshot?.notice && (
            <p className="form-message error" role="alert">
              {snapshot.notice}
            </p>
          )}
          {!content || !state ? (
            <Panel>
              <p role="status">Loading local preview…</p>
            </Panel>
          ) : (
            <>
              {section === "support" && <DemoSupport admin={admin} />}
              {section === "plans" && <DemoPlans />}
              {section === "notifications" && admin && (
                <DemoLoginNotifications />
              )}
              {section === "research" && (
                <DemoChartSection movers={content.movers} />
              )}
              {!admin && (section === "insights" || section === "overview") && (
                <DemoUpgrade key={state.demoPlan} />
              )}
              {section === "overview" && (
                <>
                  <BrandTagline />
                  {admin && (
                    <div className="preview-operations">
                      <span>
                        {
                          state.tickets.filter((t) => t.status !== "resolved")
                            .length
                        }{" "}
                        sample tickets need attention
                      </span>
                      <span>
                        {state.loginEvents.length} simulated login events
                      </span>
                      <span>
                        Sample membership:{" "}
                        {state.demoPlan === "plus" ? "Plus" : "Free"}
                      </span>
                      <span>Users & payments: not simulated</span>
                    </div>
                  )}
                  <div className="preview-stats">
                    <Stat
                      label={admin ? "Daily Calls" : "Published calls"}
                      value={content.calls.length}
                      detail="Simulated editorial ideas"
                    />
                    <Stat
                      label={admin ? "Unpublished calls" : "Active setups"}
                      value={
                        admin
                          ? state.calls.filter((c) => !c.published).length
                          : content.calls.filter((c) => c.status === "active")
                              .length
                      }
                      detail={
                        admin
                          ? "Hidden from Member Preview"
                          : "Published sample setups"
                      }
                    />
                    <Stat
                      label="Market insights"
                      value={content.insights.length}
                      detail="Illustrative editorial context"
                    />
                    <Stat
                      label="Recommendations"
                      value={content.recommendations.length}
                      detail="Ranked sample shortlist"
                    />
                  </div>
                  <Panel className="preview-hero">
                    <div>
                      <p className="eyebrow">EVIDENCE BEFORE CONVICTION</p>
                      <h2>
                        {admin
                          ? "From draft to a clear trading plan."
                          : "Start with the plan, understand the risk."}
                      </h2>
                      <p>
                        {admin
                          ? "Create a draft, refine the levels and publish. Switch to Member Preview to see the same locally saved content."
                          : "Explore curated calls, assess the entry and stop levels, and follow completed outcomes in one workspace."}
                      </p>
                    </div>
                    <button
                      className="button"
                      onClick={() => navigate("calls")}
                    >
                      {admin ? "Manage Daily Calls" : "Explore Daily Calls"} →
                    </button>
                  </Panel>
                </>
              )}
              {(section === "calls" || section === "overview") && (
                <>
                  <SectionTitle
                    title={
                      admin
                        ? "Daily Calls · editorial desk"
                        : "Published Daily Calls"
                    }
                    sub={
                      admin
                        ? "Drafts and publication are controlled locally."
                        : "Active ideas and historical outcomes, published by the sample editorial desk."
                    }
                  />
                  {section === "calls" && admin && (
                    <div className="preview-section-actions">
                      <button className="button" onClick={() => editCall(null)}>
                        Create Daily Call
                      </button>
                    </div>
                  )}
                  {callEditor !== undefined && admin && (
                    <CallForm
                      key={callEditor?.id ?? "new"}
                      call={callEditor}
                      onClose={() => setCallEditor(undefined)}
                      onSave={(call) => {
                        updatePreview({ type: "save-call", call });
                        setCallEditor(undefined);
                        setNotice(
                          call.published
                            ? "Sample call saved and published."
                            : "Sample draft saved; hidden from Member Preview.",
                        );
                      }}
                    />
                  )}
                  {!content.calls.length && (
                    <EmptyState title="No published sample calls">
                      Publish a call from Admin Preview to show it here.
                    </EmptyState>
                  )}
                  <div className="calls-grid">
                    {(section === "overview"
                      ? content.calls
                          .filter((c) => c.status === "active")
                          .slice(0, 2)
                      : admin
                        ? content.calls
                        : content.calls.filter((c) => c.status === "active")
                    ).map((call) => (
                      <CallCard
                        key={call.id}
                        call={call}
                        admin={admin}
                        onEdit={() => editCall(call)}
                        onDelete={() => {
                          if (
                            window.confirm(
                              "Delete this sample call from local preview data?",
                            )
                          ) {
                            updatePreview({ type: "delete-call", id: call.id });
                            setNotice("Sample call deleted.");
                          }
                        }}
                      />
                    ))}
                  </div>
                  {section === "calls" && !admin && (
                    <>
                      <SectionTitle
                        title="Completed & historical calls"
                        sub="Illustrative outcomes — not a performance track record."
                      />
                      <div className="calls-grid">
                        {content.calls
                          .filter((c) => c.status !== "active")
                          .map((call) => (
                            <CallCard
                              key={call.id}
                              call={call}
                              admin={false}
                              onEdit={() => {}}
                              onDelete={() => {}}
                            />
                          ))}
                      </div>
                    </>
                  )}
                  {section === "overview" && (
                    <button
                      className="text-link preview-view-all"
                      onClick={() => navigate("calls")}
                    >
                      View all calls →
                    </button>
                  )}
                </>
              )}
              {(section === "insights" || section === "overview") &&
                (admin || state.demoPlan === "plus") && (
                  <>
                    <SectionTitle
                      title="Featured Market Insights"
                      sub="SIMULATED · Research context, not live news."
                    />
                    {section === "insights" && admin && (
                      <div className="preview-section-actions">
                        <button
                          className="button"
                          onClick={() => editInsight(null)}
                        >
                          Create Insight
                        </button>
                      </div>
                    )}
                    {insightEditor !== undefined && admin && (
                      <InsightForm
                        key={insightEditor?.id ?? "new"}
                        insight={insightEditor}
                        onClose={() => setInsightEditor(undefined)}
                        onSave={(insight) => {
                          updatePreview({ type: "save-insight", insight });
                          setInsightEditor(undefined);
                          setNotice("Sample insight saved.");
                        }}
                      />
                    )}
                    {!content.insights.length && (
                      <EmptyState title="No published insights">
                        Publish an insight from Admin Preview to show it here.
                      </EmptyState>
                    )}
                    <div className="preview-insights">
                      {(section === "overview"
                        ? content.insights.slice(0, 3)
                        : content.insights
                      ).map((i) => (
                        <Panel key={i.id} className="preview-insight">
                          <div className="call-meta">
                            <span className="preview-demo-label">
                              {i.category}
                            </span>
                            {admin && (
                              <span
                                className={`preview-visibility ${i.published ? "published" : "draft"}`}
                              >
                                {i.published
                                  ? "Published"
                                  : "Draft · Unpublished"}
                              </span>
                            )}
                          </div>
                          <h2>{i.title}</h2>
                          <p>{i.description}</p>
                          <div className="call-meta">
                            <span>{i.related}</span>
                            <span>{date(i.date)}</span>
                          </div>
                          {admin && (
                            <div className="preview-controls">
                              <button
                                className="button secondary"
                                onClick={() => editInsight(i)}
                              >
                                Edit insight
                              </button>
                              <button
                                className="button secondary"
                                onClick={() =>
                                  updatePreview({
                                    type: "publish-insight",
                                    id: i.id,
                                    published: !i.published,
                                  })
                                }
                              >
                                {i.published
                                  ? "Unpublish insight"
                                  : "Publish insight"}
                              </button>
                            </div>
                          )}
                        </Panel>
                      ))}
                    </div>
                  </>
                )}
              {(section === "recommendations" || section === "overview") && (
                <>
                  <SectionTitle
                    title="Recommended Stocks"
                    sub="SIMULATED · Ranked editorial shortlist, not personalized advice."
                  />
                  <div className="preview-recommendations">
                    {content.recommendations.map((r, index) => (
                      <Panel key={r.id}>
                        <div className="preview-recommendation">
                          <span className="preview-rank">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <div>
                            <p className="eyebrow">
                              {r.symbol} · {r.company}
                            </p>
                            <h2>{r.explanation}</h2>
                            <div className="call-meta">
                              <SignalBadge signal={r.outlook} />
                              <span>{r.risk} risk · sample</span>
                              {admin && (
                                <span
                                  className={`preview-visibility ${r.published ? "published" : "draft"}`}
                                >
                                  {r.published ? "Published" : "Unpublished"}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {admin && (
                          <div className="preview-controls">
                            <button
                              className="button secondary"
                              aria-label={"Move " + r.symbol + " up"}
                              disabled={index === 0}
                              onClick={() =>
                                updatePreview({
                                  type: "move-recommendation",
                                  id: r.id,
                                  offset: -1,
                                })
                              }
                            >
                              <ArrowUp size={15} />
                              Move up
                            </button>
                            <button
                              className="button secondary"
                              aria-label={"Move " + r.symbol + " down"}
                              disabled={
                                index === content.recommendations.length - 1
                              }
                              onClick={() =>
                                updatePreview({
                                  type: "move-recommendation",
                                  id: r.id,
                                  offset: 1,
                                })
                              }
                            >
                              <ArrowDown size={15} />
                              Move down
                            </button>
                            <button
                              className="button secondary"
                              onClick={() =>
                                updatePreview({
                                  type: "publish-recommendation",
                                  id: r.id,
                                  published: !r.published,
                                })
                              }
                            >
                              {r.published ? "Hide" : "Show"} {r.symbol}
                            </button>
                          </div>
                        )}
                      </Panel>
                    ))}
                  </div>
                </>
              )}
              {(section === "movers" || section === "overview") && (
                <>
                  <SectionTitle
                    title="Top Gainers / Losers"
                    sub="SAMPLE PRICES · SIMULATED daily moves and seven-session mini-charts."
                  />
                  <div className="calls-grid">
                    {[true, false].map((gainer) => (
                      <Panel key={String(gainer)}>
                        <SectionTitle
                          title={gainer ? "Sample gainers" : "Sample losers"}
                        />
                        {content.movers
                          .filter((m) => m.change >= 0 === gainer)
                          .map((m) => (
                            <div className="preview-mover" key={m.symbol}>
                              <div>
                                <strong>{m.symbol}</strong>
                                <small>{m.company}</small>
                              </div>
                              <MiniChart mover={m} />
                              <div>
                                <strong>{money(m.price)}</strong>
                                <span
                                  className={
                                    m.change >= 0 ? "positive" : "negative"
                                  }
                                >
                                  {percent(m.change)}
                                </span>
                              </div>
                            </div>
                          ))}
                      </Panel>
                    ))}
                  </div>
                </>
              )}
              {["users", "payments"].includes(section) && (
                <EmptyState
                  title={
                    section === "users"
                      ? "Real user management is unchanged"
                      : "Real payment functionality is unchanged"
                  }
                >
                  This preview does not connect to Supabase or contain account
                  or transaction records. Use the existing authorized admin
                  application separately when you need real operations.
                </EmptyState>
              )}
            </>
          )}
          <p className="disclaimer">
            DEMO / SIMULATED · Saved in this browser only · No real orders,
            transactions or provider requests.
          </p>
        </main>
      </div>
    </div>
  );
}

function DemoChartSection({ movers }: { movers: PreviewMover[] }) {
  const [symbol, setSymbol] = useState(movers[0]?.symbol ?? "");
  const mover = movers.find((m) => m.symbol === symbol);
  return (
    <Panel>
      <label>
        Sample instrument
        <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
          {movers.map((m) => (
            <option key={m.symbol} value={m.symbol}>
              {m.symbol} · {m.company} · SIMULATED
            </option>
          ))}
        </select>
      </label>
      <p className="preview-disclosure">
        SIMULATED CHART. These seven sample values already power the mover
        mini-charts. They are not Twelve Data history or historical
        recommendations. The real Research page uses cached provider history.
      </p>
      {mover && (
        <div className="preview-operations">
          <strong>
            {mover.symbol} · {mover.company}
          </strong>
          <span>Sample price {money(mover.price)}</span>
          <span className={mover.change >= 0 ? "positive" : "negative"}>
            {percent(mover.change)} sample daily move
          </span>
          <span>
            No live quote or AI forecast is generated in this preview.
          </span>
        </div>
      )}
      {mover ? (
        <PriceChart
          key={symbol}
          bars={mover.history.map((close, i) => ({
            date: "Sample " + (i + 1),
            close,
          }))}
          symbol={mover.symbol}
          currency="USD"
          simulated
        />
      ) : (
        <EmptyState title="No sample instrument">
          Reset demo data to restore sample charts.
        </EmptyState>
      )}
      {mover && (
        <div className="preview-forecast">
          <p className="preview-disclosure">
            <strong>SIMULATED FORECAST INPUT.</strong> The existing Tradex
            formula runs only on these seven sample closes. Missing indicators
            remain unavailable; ranges use its existing incomplete-data rules.
            These are not live forecasts or verified results. ChatGPT and Claude
            remain disconnected.
          </p>
          <ForecastComparison
            {...demoResearch(mover)}
            usage={{
              used: 0,
              allowance: 0,
              period: "Demo · external providers disabled",
            }}
          />
        </div>
      )}
    </Panel>
  );
}
