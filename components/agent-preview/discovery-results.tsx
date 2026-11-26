import type {
  DiscoveryResult,
  DiscoveryRow,
} from "@/lib/agent-preview/discovery-contracts";
import { INSTRUMENTS } from "@/lib/agent-preview/universe";
import TraceDetails from "./trace-details";
import s from "./lab.module.css";

export default function DiscoveryResults({
  rows,
  result,
  onSelect,
}: {
  rows: DiscoveryRow[];
  result: DiscoveryResult | null;
  onSelect: (symbol: string) => void;
}) {
  const ordered = [...rows].sort(
    (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity),
  );
  return (
    <>
      <section className={s.panel} id="discovery-rankings" aria-label="Discovery rankings">
        <h2>Discovery rankings</h2>
        <p>
          {rows.filter((row) => row.candidate).length} scored ·{" "}
          {rows.filter((row) => row.status === "unscanned").length} unscanned ·{" "}
          {rows.length} configured US listings
        </p>
        {result?.cutoff && (
          <p>
            Common evidence cutoff {result.cutoff} · {result.marketCredits}{" "}
            Twelve Data credits requested
          </p>
        )}
        <div className={s.tableWrap}>
          <table aria-label="Screened stock rankings">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Company</th>
                <th>Score</th>
                <th>Momentum</th>
                <th>Volatility</th>
                <th>Relative volume</th>
                <th>Trend</th>
                <th>Last daily bar</th>
                <th>Decision</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((row) => (
                <tr key={row.symbol}>
                  <td>{row.rank ?? "—"}</td>
                  <td>
                    <strong>{row.symbol}</strong> · {INSTRUMENTS[row.symbol][0]}
                    <br />
                    {INSTRUMENTS[row.symbol][1]}
                  </td>
                  <td>{row.candidate?.score.toFixed(2) ?? "—"}</td>
                  <td>
                    {row.candidate
                      ? row.candidate.momentum.toFixed(2) + "%"
                      : "—"}
                  </td>
                  <td>
                    {row.candidate
                      ? row.candidate.volatility.toFixed(2) + "%"
                      : "—"}
                  </td>
                  <td>
                    {row.candidate?.relativeVolume != null
                      ? row.candidate.relativeVolume.toFixed(2) + "×"
                      : "—"}
                  </td>
                  <td>{row.trend ?? "—"}</td>
                  <td>{row.latest ?? "—"}</td>
                  <td>{row.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {result && (
          <details>
            <summary>Ranking methodology</summary>
            <p>{result.methodology}</p>
          </details>
        )}
      </section>
      {result && (
        <section className={s.panel} id="discovery-comparison" aria-label="Candidate comparison">
          <h2>Candidate comparison</h2>
          <p>
            Finalists: {result.finalists.join(", ") || "None"} ·{" "}
            {result.usage.calls} model requests · {result.usage.inputTokens}/
            {result.usage.outputTokens} input/output tokens · USD{" "}
            {result.usage.estimatedUsd.toFixed(5)} estimated
          </p>
          <div className={s.reportGrid}>
            {result.reports.map((report) => {
              const symbol = report.input.symbol;
              const row = rows.find((item) => item.symbol === symbol);
              return (
                <article key={symbol} className={s.traceDetails}>
                  <h3>
                    #{row?.rank} · {symbol} · {report.status}
                  </h3>
                  <p>
                    Technical:{" "}
                    {report.findings.technical?.assessment ?? "Unavailable"}
                  </p>
                  <p>
                    Company:{" "}
                    {report.findings.research?.assessment ?? "Unavailable"} ·{" "}
                    {
                      report.evidence.filter((item) => item.origin === "filing")
                        .length
                    }{" "}
                    SEC evidence records
                  </p>
                  <p>
                    Risk:{" "}
                    {report.report?.risk.blocked
                      ? "Blocked by risk rules"
                      : (report.findings.risk?.assessment ?? "Unavailable")}
                  </p>
                  <p>
                    Director:{" "}
                    {report.findings.coordinator?.assessment ?? "Unavailable"}
                  </p>
                  <p>Last daily bar {row?.latest ?? "unavailable"}</p>
                  <p>
                    {report.input.config.strategy.toUpperCase()}{" "}
                    {report.input.config.shortPeriod}/
                    {report.input.config.longPeriod}
                  </p>
                  {report.backtests.map((test) => (
                    <p key={test.id}>
                      {test.id === "holdout" ? "Holdout" : "Exploration"}{" "}
                      {test.returnPercent.toFixed(2)}% return ·{" "}
                      {test.drawdown.toFixed(2)}% drawdown · {test.closedTrades}{" "}
                      closed trades · USD {test.fees.toFixed(2)} fees
                    </p>
                  ))}
                  <button
                    type="button"
                    className={s.quiet}
                    onClick={() => onSelect(symbol)}
                  >
                    Inspect {symbol} research
                  </button>
                </article>
              );
            })}
          </div>
          {result.comparisonTrace && (
            <TraceDetails
              trace={result.comparisonTrace}
              finding={result.comparison}
              evidence={result.evidence}
            />
          )}
        </section>
      )}
    </>
  );
}
