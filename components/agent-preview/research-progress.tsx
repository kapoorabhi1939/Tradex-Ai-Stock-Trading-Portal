import {
  LIVE_STAGES,
  type LiveTrace,
} from "@/lib/agent-preview/live-contracts";
import type { RunView } from "@/lib/agent-preview/local-checkpoint";
import { INSTRUMENTS, isLiveSymbol } from "@/lib/agent-preview/universe";
import { agentNames } from "./trace-details";
import s from "./lab.module.css";

export default function ResearchProgress({
  traces,
  symbols,
  job,
  busy,
}: {
  traces: Record<string, LiveTrace[]>;
  symbols: string[];
  job: RunView | null;
  busy: boolean;
}) {
  const tickers = [
    ...new Set([...symbols, ...Object.keys(traces).filter(isLiveSymbol)]),
  ];
  const comparison = traces.comparison?.at(-1);
  return (
    <section className={s.panel} aria-label="Research progress">
      <h2>Research progress</h2>
      {!tickers.length && <p>Waiting for the stock shortlist.</p>}
      {tickers.map((ticker) => (
        <section key={ticker}>
          <h3>
            {isLiveSymbol(ticker) ? INSTRUMENTS[ticker][0] : ticker} · {ticker}
          </h3>
          <ol className={s.workflow}>
            {LIVE_STAGES.map((stage) => {
              const trace = traces[ticker]?.findLast(
                (item) => item.stage === stage,
              );
              const state =
                trace?.status === "running" && !busy && job?.state !== "running"
                  ? "interrupted"
                  : trace?.status;
              const waiting =
                job?.resumable &&
                !busy &&
                (state === "failed" || state === "interrupted");
              return (
                <li key={stage} data-state={state ?? "waiting"}>
                  <strong>{agentNames[stage]}</strong>
                  <span>
                    {state === "cancelled"
                      ? "Interrupted"
                      : (state ?? "Pending")}
                  </span>
                  {waiting && <small>Waiting for retry</small>}
                  {trace?.error && <small>{trace.error}</small>}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {tickers.length > 1 && (
        <p>
          Comparative Research Coordinator ·{" "}
          {comparison?.status === "running" && !busy && job?.state !== "running"
            ? "Interrupted"
            : (comparison?.status ?? "Waiting for agent reports")}
          {comparison?.error && ` · ${comparison.error}`}
        </p>
      )}
    </section>
  );
}
