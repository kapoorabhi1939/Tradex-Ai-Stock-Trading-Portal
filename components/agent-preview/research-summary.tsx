import type { DiscoveryResult } from "@/lib/agent-preview/discovery-contracts";
import type { LiveReport } from "@/lib/agent-preview/live-contracts";
import type { RunView } from "@/lib/agent-preview/local-checkpoint";
import {
  researchSummary,
  summaryAssessment,
} from "@/lib/agent-preview/research-summary";
import { INSTRUMENTS } from "@/lib/agent-preview/universe";
import s from "./lab.module.css";

function StockSummary({ report, rank }: { report: LiveReport; rank?: number }) {
  const { symbol, config } = report.input;
  const technical = report.report?.technical;
  const risk = report.report?.risk;
  const exploration = report.backtests.find((test) => test.id === "explore");
  const holdout = report.backtests.find((test) => test.id === "holdout");
  return (
    <article className={s.stockSummary}>
      <div className={s.sectionHead}>
        <div>
          <h3>{INSTRUMENTS[symbol][0]}</h3>
          <p>
            {symbol} ·{" "}
            {rank ? `Screening rank #${rank}` : "Single-stock screen"}
          </p>
        </div>
        <span className={s.summaryBadge}>
          {report.status === "complete"
            ? "Researched"
            : report.status === "screened-out"
              ? "Screened out"
              : "Partial"}
        </span>
      </div>
      <p>
        <strong>Research assessment</strong> · {summaryAssessment(report)}
      </p>
      {report.latest && (
        <p>
          Last available close · USD {report.latest.close.toFixed(2)} on{" "}
          {report.latest.date}
        </p>
      )}
      <dl className={s.findingList}>
        <div>
          <dt>Positive evidence</dt>
          <dd>
            {technical?.bullish[0]?.text ??
              "No positive price signal was recorded."}
          </dd>
        </div>
        <div>
          <dt>Negative evidence</dt>
          <dd>
            {technical?.bearish[0]?.text ??
              "No negative price signal was recorded."}
          </dd>
        </div>
        <div>
          <dt>Risk to investigate</dt>
          <dd>
            {risk?.blocked
              ? "Risk rules blocked the backtest."
              : (risk?.concerns[0]?.text ??
                (risk
                  ? `Price fell as much as ${risk.drawdown.toFixed(2)}% from a prior peak in the screening window.`
                  : "Risk review unavailable."))}
          </dd>
        </div>
      </dl>
      <h4>Backtesting snapshot</h4>
      {exploration || holdout ? (
        <>
          <p>
            {config.shortPeriod}/{config.longPeriod}{" "}
            {config.strategy === "ema" ? "exponential" : "simple"}{" "}
            moving-average crossover
          </p>
          <dl className={s.findingList}>
            {[exploration, holdout].map((test, index) => (
              <div key={index}>
                <dt>
                  {index === 0
                    ? "Exploration"
                    : "Separate test period (holdout)"}
                </dt>
                <dd>
                  {test
                    ? `${test.returnPercent.toFixed(2)}% return · ${test.drawdown.toFixed(2)}% max drawdown · ${test.closedTrades} closed trades`
                    : "Unavailable"}
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p>No validated simulation is available.</p>
      )}
    </article>
  );
}

export default function ResearchSummary({
  discovery,
  study,
  job,
  expanded,
  onToggle,
}: {
  discovery: DiscoveryResult | null;
  study: LiveReport | null;
  job: RunView | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const summary = researchSummary(discovery, study);
  const state = discovery?.status ?? study?.status;
  const status =
    job?.state === "interrupted"
      ? "Interrupted"
      : job?.state === "failed"
        ? "Stopped"
        : state === "complete"
          ? "Complete"
          : state === "screened-out" || state === "no-candidates"
            ? "No candidates met the screen"
            : "Partial";
  return (
    <section
      className={`${s.panel} ${s.researchSummary}`}
      aria-label="Research Summary"
    >
      <div className={s.sectionHead}>
        <h2>Research Summary</h2>
        <span className={s.summaryBadge}>{status}</span>
      </div>
      <dl className={s.summaryCounts}>
        <div>
          <dt>Stocks screened</dt>
          <dd>
            {summary.screened}
            {discovery && <small> / {discovery.rows.length}</small>}
          </dd>
        </div>
        <div>
          <dt>Shortlisted</dt>
          <dd>{summary.shortlisted}</dd>
        </div>
        <div>
          <dt>Fully researched</dt>
          <dd>{summary.completed.length}</dd>
        </div>
      </dl>
      <p>Evidence cutoff · {summary.cutoff ?? "Unavailable"}</p>
      <p>
        Latest available daily bars ·{" "}
        {summary.newest
          ? summary.oldest === summary.newest
            ? summary.newest
            : `${summary.oldest} to ${summary.newest}`
          : "Unavailable"}
      </p>
      {summary.unscanned > 0 && (
        <p>
          {summary.unscanned} stocks were unscanned
          {discovery?.screening === "local-cap" ||
          (!discovery?.screening && state === "complete")
            ? " within the configured screening budget."
            : "."}
        </p>
      )}
      <h3>Executive summary</h3>
      <p>{summary.overview}</p>
      {job?.reason && <p>{job.reason}</p>}
      <p>
        Screening rank reflects historical market data. The final assessment
        also considers the company disclosures, risk rules and available
        simulation results. Current news coverage is unavailable.
      </p>
      {summary.observations.length > 0 && (
        <>
          <h3>Key findings</h3>
          <ul>
            {summary.observations.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </>
      )}
      {summary.reports.length > 0 && (
        <>
          <h3>{discovery ? "Stock comparison" : "Stock assessment"}</h3>
          <div className={s.reportGrid}>
            {summary.reports.map((report) => (
              <StockSummary
                key={report.runId}
                report={report}
                rank={
                  discovery?.rows.find(
                    (row) => row.symbol === report.input.symbol,
                  )?.rank
                }
              />
            ))}
          </div>
          {summary.reports.some((report) => report.backtests.length > 0) && (
            <p>
              Simulations use one stock at a time, estimated fees and slippage,
              and exclude dividends, taxes and market impact. Past results do
              not predict future performance.
            </p>
          )}
        </>
      )}
      <h3>What to investigate next</h3>
      <p>
        {summary.completed.length
          ? "Review where the price evidence and company disclosures agree or conflict. Check current disclosures and whether the results held up in the separate test period before drawing a conclusion."
          : "Review the saved screening decisions and complete any remaining evidence checks before comparing candidates."}
      </p>
      <button
        type="button"
        className={s.primary}
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls="expanded-research"
      >
        {expanded ? "Hide Expanded Research" : "View Expanded Research"}
      </button>
    </section>
  );
}
