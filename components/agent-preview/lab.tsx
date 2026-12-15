"use client";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CircleCheck,
  Clock,
  Database,
  FlaskConical,
  Search,
  Shield,
  Sparkles,
  StopCircle,
  XCircle,
} from "lucide-react";
import ReportView from "./report";
import {
  DEFAULT_INPUT,
  MODELS,
  STAGES,
  UNIVERSE,
  type LabEvent,
  type LabResult,
  type Scan,
  type Stage,
  type StageLog,
} from "@/lib/agent-preview/contracts";
import s from "./lab.module.css";

const stages = {
  scanner: {
    name: "Market Scanner",
    icon: Search,
    task: "Screen the selected universe",
    section: "lab-candidates",
  },
  technical: {
    name: "Technical Analyst",
    icon: Activity,
    task: "Measure trend and price levels",
    section: "lab-technical",
  },
  research: {
    name: "Research Analyst",
    icon: Database,
    task: "Find dated company evidence",
    section: "lab-research",
  },
  risk: {
    name: "Risk Analyst",
    icon: Shield,
    task: "Challenge the thesis",
    section: "lab-risk",
  },
  coordinator: {
    name: "Research Coordinator",
    icon: Sparkles,
    task: "Combine evidence and limitations",
    section: "lab-report",
  },
} as const;
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;

export default function AgentLab({
  endpoint = "/api/agent-preview/run",
  embedded = false,
  initialResult = null,
  summarize = false,
}: {
  endpoint?: string;
  embedded?: boolean;
  initialResult?: LabResult | null;
  summarize?: boolean;
}) {
  const Root = embedded ? "section" : "main";
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState(DEFAULT_INPUT);
  const [scan, setScan] = useState<Scan | null>(initialResult?.scan ?? null);
  const [result, setResult] = useState<LabResult | null>(initialResult);
  const [selected, setSelected] = useState<string | null>(
    initialResult?.reports[0]?.candidate.symbol ?? null,
  );
  const [logs, setLogs] = useState<Partial<Record<Stage, StageLog>>>(
    Object.fromEntries(
      (initialResult?.logs ?? []).map((log) => [log.stage, log]),
    ),
  );
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const report = result?.reports.find((r) => r.candidate.symbol === selected);
  const active = STAGES.find((stage) => logs[stage]?.status === "running");
  const valid =
    input.symbols.length > 0 &&
    input.minimumMomentum >= -30 &&
    input.minimumMomentum <= 30 &&
    input.maximumVolatility >= 5 &&
    input.maximumVolatility <= 150;

  async function execute(action: "scan" | "analyze") {
    if (request.current || !valid) return;
    const controller = new AbortController();
    request.current = controller;
    setRunning(true);
    setLogs({});
    setScan(null);
    setResult(null);
    setMessage("");
    setSelected(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
          "X-TradeX-Agent-Lab": "1",
        },
        body: JSON.stringify({ action, input }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const error = await response.json();
        throw Error(error.message ?? "The analysis could not start.");
      }
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let pending = "",
        finished = false;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          pending += value;
          const lines = pending.split("\n");
          pending = lines.pop() ?? "";
          for (const line of lines) {
            if (!line || controller.signal.aborted) continue;
            const event = JSON.parse(line) as LabEvent;
            if (event.type === "stage")
              setLogs((previous) => ({
                ...previous,
                [event.log.stage]: event.log,
              }));
            if (event.type === "scan") {
              setScan(event.scan);
              setSelected(event.scan.candidates[0]?.symbol ?? null);
            }
            if (event.type === "error") throw Error(event.message);
            if (event.type === "result") {
              finished = true;
              setResult(event.result);
              if (action === "analyze")
                setSelected(event.result.reports[0]?.candidate.symbol ?? null);
              setMessage(
                action === "scan"
                  ? "Screen complete. Start analysis to build the research report."
                  : event.result.status === "partial"
                    ? "Analysis complete. Some evidence or reasoning was unavailable."
                    : "Analysis complete.",
              );
            }
          }
        }
        if (!finished && !controller.signal.aborted)
          throw Error("The analysis stream closed early.");
      } finally {
        await reader.cancel().catch(() => {});
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setMessage(error instanceof Error ? error.message : "Analysis failed.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setRunning(false);
      }
    }
  }

  function cancel() {
    request.current?.abort();
    setMessage("Analysis canceled. You can start a new run.");
    setLogs((previous) =>
      Object.fromEntries(
        Object.entries(previous).map(([key, log]) => [
          key,
          log.status === "running"
            ? { ...log, status: "failed", detail: "Canceled." }
            : log,
        ]),
      ),
    );
  }

  return (
    <Root className={s.lab} id={embedded ? undefined : "main-content"}>
      <header className={s.hero}>
        <div className={s.brand}>
          <FlaskConical size={18} /> TradeX
        </div>
        <div className={s.heroBody}>
          <div>
            {embedded ? (
              <h2>Research simulation</h2>
            ) : (
              <h1>Stock Research Lab</h1>
            )}
            <p>
              Screen a fixed stock universe, inspect the evidence, and test a
              strategy against the same price series.
            </p>
          </div>
          <div className={s.mode}>
            <span className={s.tag}>
              {input.data === "fixture" && input.reasoning === "mock"
                ? "DEMONSTRATION DATA"
                : "LIVE PROVIDER MODE"}
            </span>
            <span>
              {embedded
                ? "Synthetic prices · mock agent reasoning · account-owned result"
                : "Local preview · simulated trades"}
            </span>
          </div>
        </div>
      </header>
      <div className={s.workspace}>
        <aside className={s.sidebar} aria-label="Research controls">
          <section className={s.panel}>
            <h2>Scan settings</h2>
            <fieldset className={s.fieldset} disabled={running}>
              <legend>Stock universe</legend>
              <div className={s.symbols}>
                {UNIVERSE.map((symbol) => (
                  <label key={symbol}>
                    <input
                      type="checkbox"
                      checked={input.symbols.includes(symbol)}
                      onChange={(event) =>
                        setInput({
                          ...input,
                          symbols: event.target.checked
                            ? UNIVERSE.filter(
                                (ticker) =>
                                  ticker === symbol ||
                                  input.symbols.includes(ticker),
                              )
                            : input.symbols.filter(
                                (ticker) => ticker !== symbol,
                              ),
                        })
                      }
                    />{" "}
                    {symbol}
                  </label>
                ))}
              </div>
              <label>
                Min. 20-bar momentum (%)
                <input
                  type="number"
                  min="-30"
                  max="30"
                  step="0.5"
                  value={
                    Number.isNaN(input.minimumMomentum)
                      ? ""
                      : input.minimumMomentum
                  }
                  onChange={(event) =>
                    setInput({
                      ...input,
                      minimumMomentum: event.target.valueAsNumber,
                    })
                  }
                />
              </label>
              <label>
                Max. annualized volatility (%)
                <input
                  type="number"
                  min="5"
                  max="150"
                  value={
                    Number.isNaN(input.maximumVolatility)
                      ? ""
                      : input.maximumVolatility
                  }
                  onChange={(event) =>
                    setInput({
                      ...input,
                      maximumVolatility: event.target.valueAsNumber,
                    })
                  }
                />
              </label>
            </fieldset>
            {!valid && (
              <p className={s.error}>
                Select a ticker. Momentum must be −30 to 30%, volatility 5 to
                150%.
              </p>
            )}
            <div className={s.commandActions}>
              <button
                className={s.primary}
                type="button"
                disabled={!valid || running}
                onClick={() => void execute("scan")}
              >
                <Search size={16} /> Find opportunities
              </button>
              <button
                className={s.quiet}
                type="button"
                disabled={!valid || running}
                onClick={() => void execute("analyze")}
              >
                <Activity size={16} /> Start analysis
              </button>
              <button
                className={s.cancel}
                type="button"
                disabled={!running}
                onClick={cancel}
              >
                <StopCircle size={16} /> Cancel analysis
              </button>
            </div>
            <p role="status" className={s.status}>
              {message ||
                (active
                  ? stages[active].task
                  : running
                    ? "Starting analysis…"
                    : "")}
            </p>
          </section>
          <section className={s.panel}>
            <h2>Providers</h2>
            <dl className={s.providers}>
              <div>
                <dt>Fixture market</dt>
                <dd>Ready</dd>
              </div>
              <div>
                <dt>Company archive</dt>
                <dd>Ready</dd>
              </div>
              <div>
                <dt>Twelve Data</dt>
                <dd>Disabled</dd>
              </div>
              <div>
                <dt>OpenAI</dt>
                <dd>Disabled</dd>
              </div>
            </dl>
            {result && (
              <p className={s.usage}>
                {MODELS[result.provenance.input.reasoning]}
                <br />
                {result.usage.calls} model requests · {result.usage.inputTokens}
                /{result.usage.outputTokens} input/output tokens · USD{" "}
                {result.usage.estimatedUsd.toFixed(5)} estimated
              </p>
            )}
          </section>
        </aside>
        <div className={s.main}>
          <section className={s.panel} aria-labelledby="lab-workflow">
            <h2 id="lab-workflow">Agent workflow</h2>
            <ol className={s.workflow}>
              {STAGES.map((stage) => {
                const log = logs[stage],
                  details = stages[stage],
                  Icon = details.icon;
                const Status =
                  log?.status === "completed"
                    ? CircleCheck
                    : log?.status === "failed"
                      ? XCircle
                      : Clock;
                return (
                  <li key={stage} data-state={log?.status ?? "idle"}>
                    <div className={s.stageTop}>
                      <Icon size={18} />
                      <span>
                        <Status size={13} /> {log?.status ?? "idle"}
                      </span>
                    </div>
                    <strong>{details.name}</strong>
                    <small>{log?.detail ?? details.task}</small>
                    {log && log.status !== "running" && (
                      <small>
                        {log.durationMs.toFixed(1)} ms
                        {log.sourceIds.length
                          ? ` · ${log.sourceIds.length} sources`
                          : ""}
                      </small>
                    )}
                    {log?.status === "completed" &&
                      (stage === "scanner" ? !!scan : !!report) && (
                        <a href={`#${details.section}`}>View output ↗</a>
                      )}
                  </li>
                );
              })}
            </ol>
          </section>
          <section className={s.panel} id="lab-candidates">
            <div className={s.sectionHead}>
              <div>
                <h2>Ranked candidates</h2>
                <p>
                  {scan
                    ? `${scan.candidates.length} matched the screen`
                    : "Run the screen or start the full analysis."}
                </p>
              </div>
              {result && (
                <span className={s.tag}>
                  {result.provenance.input.data === "twelve-data"
                    ? "Historical"
                    : "Synthetic"}
                </span>
              )}
            </div>
            {scan && (
              <>
                <div className={s.candidates}>
                  {scan.candidates.map((candidate, index) => (
                    <button
                      type="button"
                      key={candidate.symbol}
                      className={s.candidate}
                      aria-pressed={selected === candidate.symbol}
                      onClick={() => setSelected(candidate.symbol)}
                    >
                      <span>
                        <small>Rank {index + 1}</small>
                        <strong>{candidate.symbol}</strong>
                      </span>
                      <span>
                        <small>Score</small>
                        <b>{candidate.score.toFixed(2)}</b>
                      </span>
                      <span>
                        <small>Momentum</small>
                        <b>{pct(candidate.momentum)}</b>
                      </span>
                      <span>
                        <small>Volatility</small>
                        <b>{candidate.volatility.toFixed(2)}%</b>
                      </span>
                      <span>
                        <small>SMA gap</small>
                        <b>{pct(candidate.maGap)}</b>
                      </span>
                      <span>
                        <small>Rel. volume</small>
                        <b>
                          {candidate.relativeVolume === null
                            ? "—"
                            : candidate.relativeVolume.toFixed(2) + "×"}
                        </b>
                      </span>
                    </button>
                  ))}
                </div>
                {!scan.candidates.length && (
                  <p>No candidates qualify. Try adjusting the filters.</p>
                )}
                {scan.excluded.length > 0 && (
                  <ul>
                    {scan.excluded.map((item) => (
                      <li key={item.symbol}>
                        {item.symbol} · {item.reason}
                      </li>
                    ))}
                  </ul>
                )}
                <details>
                  <summary>Ranking methodology</summary>
                  <p>{scan.methodology}</p>
                </details>
                {selected &&
                  result &&
                  result.logs.some((log) => log.stage === "coordinator") &&
                  !report && <p>Research could not complete for {selected}.</p>}
              </>
            )}
          </section>
          {report &&
            (summarize ? (
              <section className={s.panel}>
                <h2>Research Summary</h2>
                <p>
                  {report.candidate.symbol} · Synthetic study · Mock reasoning
                </p>
                <p>{report.summary}</p>
                <p>
                  Inspect the five role outputs, numerical evidence and
                  simulated strategy results below. This is not external AI
                  provider output.
                </p>
                <button
                  type="button"
                  className={s.quiet}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded
                    ? "Hide Expanded Research"
                    : "View Expanded Research"}
                </button>
                {expanded && (
                  <div>
                    <h2>Expanded Research</h2>
                    <ReportView key={report.candidate.symbol} report={report} />
                  </div>
                )}
              </section>
            ) : (
              <ReportView key={report.candidate.symbol} report={report} />
            ))}
        </div>
      </div>
      <footer className={s.footer}>
        Research and simulated backtests · {embedded ? "Private account workspace" : "Local workspace"}
      </footer>
    </Root>
  );
}
