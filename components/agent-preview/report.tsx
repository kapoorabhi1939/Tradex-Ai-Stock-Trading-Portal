import type { Config } from "@/lib/algo-preview/types";
import BacktestPanel from "./backtest-panel";
import { analysisWindow } from "@/lib/agent-preview/stages";
import type {
  Evidence,
  Reasoning,
  Report,
} from "@/lib/agent-preview/contracts";
import s from "./lab.module.css";

const measurements: Record<string, [string, string]> = {
  close: ["Close", ""],
  momentum20: ["20-bar momentum", "%"],
  sma20: ["SMA 20", ""],
  sma50: ["SMA 50", ""],
  sma200: ["SMA 200", ""],
  ema12: ["EMA 12", ""],
  ema26: ["EMA 26", ""],
  macd: ["MACD", ""],
  macdSignal9: ["MACD signal", ""],
  macdHistogram: ["MACD histogram", ""],
  sma60: ["SMA 60", ""],
  ema20: ["EMA 20", ""],
  ema50: ["EMA 50", ""],
  rsi14: ["RSI 14", ""],
  atr14: ["ATR 14", ""],
  annualizedVolatility: ["Annualized volatility", "%"],
  relativeVolume: ["Relative volume", "×"],
  support: ["Support", ""],
  resistance: ["Resistance", ""],
};
function EvidenceList({ rows }: { rows: Evidence[] }) {
  return rows.length ? (
    <ul>
      {rows.map((item) => (
        <li key={item.id}>
          {item.text}{" "}
          <a
            href={`#source-${item.sourceId}`}
            aria-label={`Source for ${item.id}`}
          >
            ↗
          </a>
        </li>
      ))}
    </ul>
  ) : (
    <p>No supporting evidence in this group.</p>
  );
}
function ReasonedEvidence({
  result,
  rows,
}: {
  result: Reasoning;
  rows: Evidence[];
}) {
  return (
    <div className={s.reasoning}>
      <strong>
        {result.status === "openai"
          ? "OpenAI evidence selection"
          : result.status === "mock"
            ? "Mock AI evidence selection"
            : "Reasoning unavailable"}
      </strong>
      {result.evidenceIds.length ? (
        <EvidenceList
          rows={result.evidenceIds.flatMap((id) =>
            rows.filter((item) => item.id === id),
          )}
        />
      ) : (
        <p>{result.detail}</p>
      )}
    </div>
  );
}
export default function ReportView({
  report,
  liveConfig,
}: {
  report: Report;
  liveConfig?: Config;
}) {
  const { candidate, technical, research, risk, sources, series } = report;
  const cutoff = analysisWindow(series).at(-1)!.date;
  return (
    <>
      <section className={s.panel} id="lab-report">
        <div className={s.sectionHead}>
          <div>
            <h2>{candidate.symbol} research report</h2>
            <p>
              Evidence through {cutoff} ·{" "}
              {series.source.kind === "synthetic"
                ? "Demonstration prices"
                : "Historical market prices"}{" "}
              · {risk.stale ? "Stale" : "Dated snapshot"}
            </p>
          </div>
          <span className={s.tag}>{technical.trend} trend</span>
        </div>
        <p>{report.summary}</p>
        <div className={s.reportGrid}>
          <div>
            <h3>Disagreements</h3>
            {report.disagreements.length ? (
              <ul>
                {report.disagreements.map((entry) => (
                  <li key={entry}>{entry}</li>
                ))}
              </ul>
            ) : (
              <p>No conflict detected among measured signals.</p>
            )}
          </div>
          <div>
            <h3>Missing information</h3>
            <ul>
              {report.missing.map((entry) => (
                <li key={entry}>{entry}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <section className={s.panel} id="lab-technical">
        <h2>Technical evidence</h2>
        <p>
          Daily bars from {series.bars[0].date} through {cutoff} · USD
        </p>
        <dl className={s.metrics}>
          {Object.entries(technical.measurements).map(([key, value]) => {
            const [label, unit] = measurements[key] ?? [key, ""];
            return (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {value === null ? "Unavailable" : value.toFixed(2) + unit}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className={s.reportGrid}>
          <div>
            <h3>Bullish evidence</h3>
            <EvidenceList rows={technical.bullish} />
          </div>
          <div>
            <h3>Bearish evidence</h3>
            <EvidenceList rows={technical.bearish} />
          </div>
        </div>
        {technical.observations.length > 0 && (
          <>
            <h3>Levels and invalidation</h3>
            <EvidenceList rows={technical.observations} />
          </>
        )}
        {!liveConfig && (
          <ReasonedEvidence
            result={technical.explanation}
            rows={[
              ...technical.bullish,
              ...technical.bearish,
              ...technical.observations,
            ]}
          />
        )}
      </section>
      <section className={s.panel} id="lab-research">
        <h2>Company and news research</h2>
        <p>
          {research.status === "sourced"
            ? liveConfig
              ? "Retrieved SEC evidence"
              : "Archived company disclosure"
            : "Company research unavailable"}
        </p>
        {research.facts.length > 0 && <EvidenceList rows={research.facts} />}
        <ul>
          {research.missing.map((entry) => (
            <li key={entry}>{entry}</li>
          ))}
        </ul>
        {!liveConfig && (
          <ReasonedEvidence result={research.summary} rows={research.facts} />
        )}
      </section>
      <section className={s.panel} id="lab-risk">
        <h2>Risk assessment</h2>
        <p>Rules calculated on the screening window.</p>
        <dl className={s.metrics}>
          <div>
            <dt>Annualized volatility</dt>
            <dd>{risk.volatility.toFixed(2)}%</dd>
          </div>
          <div>
            <dt>Price drawdown</dt>
            <dd>{risk.drawdown.toFixed(2)}%</dd>
          </div>
          <div>
            <dt>Backtest handoff</dt>
            <dd>{risk.blocked ? "Blocked" : "Available"}</dd>
          </div>
        </dl>
        <ul>
          {risk.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <h3>Strategy failure scenarios</h3>
        <EvidenceList rows={risk.concerns} />
        {!liveConfig && (
          <ReasonedEvidence result={risk.assessment} rows={risk.concerns} />
        )}
      </section>
      <section className={s.panel}>
        <h2>Sources</h2>
        <ul className={s.sources}>
          {sources.map((source) => (
            <li key={source.id} id={`source-${source.id}`}>
              <strong>
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title} ↗
                  </a>
                ) : (
                  source.title
                )}
              </strong>
              <span>
                {source.url ? "Published" : "Series ends"} {source.date}
                {source.id === series.source.id && series.retrievedAt
                  ? ` · Retrieved ${new Date(series.retrievedAt).toISOString()}`
                  : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <BacktestPanel report={report} fixedConfig={liveConfig} />
    </>
  );
}
