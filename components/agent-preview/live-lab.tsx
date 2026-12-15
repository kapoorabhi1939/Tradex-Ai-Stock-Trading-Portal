"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { FlaskConical } from "lucide-react";
import { DEFAULT_INPUT, type Scan } from "@/lib/agent-preview/contracts";
import {
  LIVE_STAGES,
  type LiveEvent,
  type LiveReport,
  type LiveTrace,
} from "@/lib/agent-preview/live-contracts";
import type { RunView } from "@/lib/agent-preview/local-checkpoint";
import ReportView from "./report";
import DiscoveryResults from "./discovery-results";
import ResearchSummary from "./research-summary";
import ResearchProgress from "./research-progress";
import { LIVE_UNIVERSE, type LiveSymbol } from "@/lib/agent-preview/universe";
import type {
  DiscoveryEvent,
  DiscoveryResult,
} from "@/lib/agent-preview/discovery-contracts";
import TraceDetails, { agentNames } from "./trace-details";
import s from "./lab.module.css";

const routeFor = (workspace: boolean, discovery: boolean) =>
  workspace
    ? discovery
      ? "/api/research/agents/discover"
      : "/api/research/agents/live"
    : discovery
      ? "/api/agent-preview/discover"
      : "/api/agent-preview/live";
const headers = {
  "Content-Type": "application/json",
  "X-TradeX-Agent-Lab": "1",
};

function post(
  path: string,
  body: object,
  signal?: AbortSignal,
  stream = false,
) {
  return fetch(path, {
    method: "POST",
    headers: stream ? { ...headers, Accept: "application/x-ndjson" } : headers,
    body: JSON.stringify(body),
    signal,
  });
}

function tracesFrom(reports: LiveReport[], comparison?: LiveTrace[]) {
  return Object.fromEntries([
    ...reports.map((report) => [report.input.symbol, report.traces]),
    ...(comparison?.length ? [["comparison", comparison]] : []),
  ]);
}

export default function LiveLab({
  status,
  dates,
  workspace = false,
  sharedSamples = true,
}: {
  workspace?: boolean;
  sharedSamples?: boolean;
  status: { enabled: boolean; missing: string[]; configurationValid: boolean };
  dates: { start: string; end: string };
}) {
  const [symbol, setSymbol] = useState<LiveSymbol>("AAPL");
  const [discovering, setDiscovering] = useState(true);
  const [discovery, setDiscovery] = useState<DiscoveryResult | null>(null);
  const [result, setResult] = useState<LiveReport | null>(null);
  const [range, setRange] = useState(dates);
  const [strategy, setStrategy] = useState<"sma" | "ema">("sma");
  const [fee, setFee] = useState(1),
    [slippageBps, setSlippage] = useState(5);
  const [token, setToken] = useState("");
  const [unlocked, setUnlocked] = useState(workspace);
  const [executionAllowed, setExecutionAllowed] = useState(!workspace);
  const [sampleView, setSampleView] = useState(false);
  const endpoint = routeFor(workspace, false);
  const Root = workspace ? "section" : "main";
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [message, setMessage] = useState("");
  const [scan, setScan] = useState<Scan | null>(null);
  const [traces, setTraces] = useState<Record<string, LiveTrace[]>>({});
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [job, setJob] = useState<RunView | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const active = useRef<AbortController | null>(null);
  const savedRequest = useRef<AbortController | null>(null);

  const showResult = useCallback((next: DiscoveryResult | LiveReport) => {
    if ("rows" in next) {
      setDiscovery(next);
      setResult(next.reports[0] ?? null);
      setShortlist(next.finalists.slice(0, next.expectedResearch ?? 2));
      setTraces(
        tracesFrom(
          next.reports,
          next.comparisonTrace
            ? [...(next.comparisonAttempts ?? []), next.comparisonTrace]
            : [],
        ),
      );
    } else {
      setDiscovery(null);
      setResult(next);
      setShortlist([next.input.symbol]);
      setTraces(tracesFrom([next]));
    }
  }, []);

  const loadCheckpoint = useCallback(
    async (forDiscovery: boolean, signal?: AbortSignal) => {
      const response = await post(
        routeFor(workspace, forDiscovery),
        { action: "status" },
        signal,
      );
      if (signal?.aborted) return;
      if (response.status === 401) {
        setUnlocked(false);
        setMessage(
          "Local lab authorization expired. Unlock again to open saved research.",
        );
        return;
      }
      if (response.status === 404) return;
      if (!response.ok) throw Error("Saved research could not be opened.");
      const saved: {
        job: RunView | null;
        result?: DiscoveryResult | LiveReport;
      } = await response.json();
      if (signal?.aborted) return;
      if (!saved.job) {
        if (workspace)
          setMessage("No checkpoint is saved for this account yet.");
        return;
      }
      setJob(saved.job);
      setSampleView(false);
      if (saved.result) showResult(saved.result);
      setMessage(
        saved.job.reason ??
          (saved.job.state === "running"
            ? "Research is still stopping or running in another tab. Open the checkpoint again when it finishes."
            : saved.job.resumable
              ? "Saved progress is available. Resume research to continue."
              : ""),
      );
    },
    [showResult, workspace],
  );

  useEffect(() => {
    const controller = new AbortController();
    void post(endpoint, { action: "session" }, controller.signal)
      .then(async (response) => {
        if (response.ok && !controller.signal.aborted) {
          const session = await response.json();
          if (controller.signal.aborted) return;
          setDiscovering(
            sessionStorage.getItem("tradex-research-workflow") !== "manual",
          );
          setUnlocked(true);
          if (workspace) setExecutionAllowed(session.liveAllowed === true);
        }
      })
      .catch(() => {});
    return () => {
      controller.abort();
      active.current?.abort();
      savedRequest.current?.abort();
    };
  }, [endpoint, workspace]);

  useEffect(() => {
    if (!unlocked) return;
    const controller = new AbortController();
    savedRequest.current = controller;
    queueMicrotask(() => {
      if (!controller.signal.aborted)
        void loadCheckpoint(discovering, controller.signal).catch(() => {
          if (!controller.signal.aborted)
            setMessage("Saved research could not be opened.");
        });
    });
    return () => controller.abort();
  }, [discovering, unlocked, loadCheckpoint]);

  useEffect(() => {
    if (!unlocked || busy || job?.state !== "running") return;
    const controller = new AbortController();
    const interval = window.setInterval(() => {
      void loadCheckpoint(discovering, controller.signal).catch(() => {});
    }, 1500);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [busy, discovering, job?.state, loadCheckpoint, unlocked]);

  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (active.current || !token) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setMessage("");
    try {
      const response = await post(
        endpoint,
        { action: "unlock", token },
        controller.signal,
      );
      if (!response.ok) throw Error("Local Research Lab access was denied.");
      setUnlocked(true);
    } catch (error) {
      if (!controller.signal.aborted)
        setMessage(error instanceof Error ? error.message : "Access failed.");
    } finally {
      setToken("");
      active.current = null;
      setBusy(false);
    }
  }

  async function openSaved(latest: boolean, sample = false) {
    if (busy) return;
    savedRequest.current?.abort();
    setBusy(true);
    try {
      if (!latest) {
        await loadCheckpoint(discovering);
        return;
      }
      const response = await post(routeFor(workspace, sample || discovering), {
        action: sample ? "sample" : "latest",
      });
      if (response.status === 401) setUnlocked(false);
      if (!response.ok)
        throw Error(
          response.status === 404
            ? "No completed research was saved yet."
            : "Saved research could not be opened.",
        );
      showResult(await response.json());
      if (sample) setDiscovering(true);
      setSampleView(sample);
      setScan(null);
      setJob(null);
      setExpanded(false);
      setMessage(
        sample
          ? "Shared historical lab research opened. These results are dated examples."
          : "Opened your last completed report.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Saved research could not be opened.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function run(resume = false) {
    if (
      !executionAllowed ||
      active.current ||
      !unlocked ||
      (resume && !job?.resumable)
    )
      return;
    setSampleView(false);
    savedRequest.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setExpanded(false);
    setMessage("Waiting for validated market history…");
    if (!resume) {
      setTraces({});
      setShortlist(discovering ? [] : [symbol]);
      setScan(null);
    }
    const inputs = {
      ...range,
      symbol,
      strategy,
      fee,
      slippageBps,
      minimumMomentum: DEFAULT_INPUT.minimumMomentum,
      maximumVolatility: DEFAULT_INPUT.maximumVolatility,
    };
    const path = routeFor(workspace, discovering);
    try {
      const response = await post(
        path,
        resume
          ? { action: "resume", revision: job?.revision }
          : discovering
            ? { action: "start", ...inputs }
            : { action: "start", input: inputs },
        controller.signal,
        true,
      );
      if (!response.ok || !response.body) {
        if (response.status === 401) {
          setUnlocked(false);
          throw Error(
            "Local lab authorization expired. Unlock again to resume saved research.",
          );
        }
        const error = await response.json();
        throw Error(error.message || "Live research is unavailable.");
      }
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let pending = "";
      let finished = false;
      try {
        for (;;) {
          const next = await reader.read();
          if (next.done) break;
          pending += next.value;
          const lines = pending.split("\n");
          pending = lines.pop() ?? "";
          for (const line of lines) {
            if (!line || controller.signal.aborted) continue;
            const event: LiveEvent | DiscoveryEvent = JSON.parse(line);
            switch (event.type) {
              case "research-started":
                setRevision(event.revision);
                setJob(null);
                break;
              case "discovery-progress":
                setMessage(event.message);
                if (event.shortlist) setShortlist(event.shortlist);
                break;
              case "discovery-trace":
              case "trace": {
                const trace = event.trace;
                const ticker =
                  event.type === "discovery-trace"
                    ? event.symbol
                    : (trace.input?.symbol ?? shortlist[0] ?? symbol);
                setTraces((old) => ({
                  ...old,
                  [ticker]: [
                    ...(old[ticker] ?? []).filter(
                      (entry) =>
                        entry.stage !== trace.stage ||
                        entry.attempt !== trace.attempt,
                    ),
                    trace,
                  ],
                }));
                break;
              }
              case "scan":
                setScan(event.scan);
                break;
              case "discovery-result":
              case "live-result":
                finished = true;
                showResult(event.result);
                break;
              case "error":
                throw Error(event.message);
            }
          }
        }
        if (!finished)
          throw Error(
            "Research connection closed. Reopen the checkpoint to recover saved work.",
          );
      } finally {
        await reader.cancel().catch(() => {});
      }
      await loadCheckpoint(discovering, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        await loadCheckpoint(discovering, controller.signal).catch(() => {});
        setMessage(
          error instanceof Error ? error.message : "Live research failed.",
        );
      }
    } finally {
      active.current = null;
      setRevision(null);
      setStopping(false);
      setBusy(false);
    }
  }

  async function cancel() {
    if (!revision || stopping) return;
    setStopping(true);
    try {
      const response = await post(routeFor(workspace, discovering), {
        action: "cancel",
        revision,
      });
      if (!response.ok)
        throw Error("The run is no longer active or authorization expired.");
      setMessage("Stopping research and saving validated work…");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Research could not be stopped.",
      );
      setStopping(false);
    }
  }

  const visibleReport = result || discovery;
  const usage = discovery?.usage ?? result?.usage;
  return (
    <Root id={workspace ? undefined : "main-content"} className={s.lab}>
      <header className={s.hero} hidden={workspace}>
        <div className={s.brand}>
          <FlaskConical size={18} /> TradeX
        </div>
        <div className={s.heroBody}>
          <div>
            <h1>Stock Research Lab</h1>
            <p>
              Twelve Data daily history, SEC filings and five tool-using OpenAI
              agents.
            </p>
          </div>
          <span className={s.tag}>LIVE RESEARCH · HISTORICAL DATA</span>
        </div>
      </header>
      <div className={s.workspace}>
        <aside className={s.sidebar}>
          <section className={s.panel}>
            <h2>Live research settings</h2>
            {!status.enabled && !workspace ? (
              <div>
                <p>
                  Live Research is disabled. Enable it in the local server
                  configuration after approval.
                </p>
                {status.missing.length > 0 && (
                  <ul>
                    {status.missing.map((name) => (
                      <li key={name}>
                        <code>{name}</code>
                      </li>
                    ))}
                  </ul>
                )}
                {!status.configurationValid && !status.missing.length && (
                  <p>
                    Review the local access, model and budget configuration.
                  </p>
                )}
              </div>
            ) : !unlocked && !workspace ? (
              <form onSubmit={unlock} className={s.controls}>
                <label>
                  Local lab access token
                  <input
                    autoComplete="off"
                    type="password"
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    required
                  />
                </label>
                <button className={s.primary} type="submit" disabled={busy}>
                  Unlock live research
                </button>
              </form>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void run();
                }}
              >
                {workspace && !executionAllowed && (
                  <p>
                    Live provider execution awaits separate server approval.
                    Review historical research or use the clearly labeled
                    fixture simulation with your current account.
                  </p>
                )}
                <fieldset
                  className={s.fieldset}
                  disabled={busy}
                  hidden={workspace && !executionAllowed}
                >
                  <label>
                    Workflow
                    <select
                      value={discovering ? "discover" : "manual"}
                      onChange={(event) => {
                        const next = event.target.value === "discover";
                        sessionStorage.setItem(
                          "tradex-research-workflow",
                          next ? "discover" : "manual",
                        );
                        setDiscovering(next);
                        setDiscovery(null);
                        setResult(null);
                        setJob(null);
                        setTraces({});
                        setShortlist([]);
                        setScan(null);
                        setExpanded(false);
                        setMessage("");
                      }}
                    >
                      <option value="discover">Automatic discovery</option>
                      <option value="manual">Single-ticker research</option>
                    </select>
                  </label>
                  {!discovering && (
                    <label>
                      Ticker
                      <select
                        value={symbol}
                        onChange={(event) =>
                          setSymbol(event.target.value as typeof symbol)
                        }
                      >
                        {LIVE_UNIVERSE.map((value) => (
                          <option key={value}>{value}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Start date
                    <input
                      type="date"
                      value={range.start}
                      required
                      onChange={(event) =>
                        setRange({ ...range, start: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    End date
                    <input
                      type="date"
                      value={range.end}
                      required
                      max={dates.end}
                      onChange={(event) =>
                        setRange({ ...range, end: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Strategy
                    <select
                      value={strategy}
                      onChange={(event) =>
                        setStrategy(
                          event.target.value === "ema" ? "ema" : "sma",
                        )
                      }
                    >
                      <option value="sma">SMA 10/30</option>
                      <option value="ema">EMA 12/26</option>
                    </select>
                  </label>
                  <label>
                    Commission (USD)
                    <input
                      type="number"
                      min="0"
                      max="1000"
                      step=".01"
                      value={Number.isNaN(fee) ? "" : fee}
                      required
                      onChange={(event) => setFee(event.target.valueAsNumber)}
                    />
                  </label>
                  <label>
                    Slippage (bps)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={Number.isNaN(slippageBps) ? "" : slippageBps}
                      required
                      onChange={(event) =>
                        setSlippage(event.target.valueAsNumber)
                      }
                    />
                  </label>
                </fieldset>
                <p>
                  Starting analysis uses provider credits. The strategy is fixed
                  before the holdout runs.
                </p>
                <div className={s.commandActions}>
                  <button
                    className={s.primary}
                    type="submit"
                    disabled={busy || !executionAllowed}
                    hidden={workspace && !executionAllowed}
                  >
                    {discovering ? "Find opportunities" : "Start analysis"}
                  </button>
                  <button
                    className={s.cancel}
                    type="button"
                    disabled={!busy || !revision || stopping}
                    hidden={workspace && !executionAllowed}
                    onClick={cancel}
                  >
                    {stopping ? "Stopping…" : "Cancel analysis"}
                  </button>
                  {workspace && sharedSamples && (
                    <button
                      type="button"
                      className={s.primary}
                      disabled={busy}
                      onClick={() => void openSaved(true, true)}
                    >
                      Open historical research sample
                    </button>
                  )}
                  <button
                    type="button"
                    className={s.quiet}
                    disabled={busy}
                    onClick={() => void openSaved(true)}
                  >
                    {discovering
                      ? "Open latest discovery"
                      : "Open latest study"}
                  </button>

                  <button
                    type="button"
                    className={s.quiet}
                    disabled={busy}
                    onClick={() => void openSaved(false)}
                  >
                    Open saved checkpoint
                  </button>
                  {job?.resumable && (
                    <button
                      type="button"
                      className={s.primary}
                      disabled={busy || job.state === "running"}
                      onClick={() => void run(true)}
                    >
                      Resume Research
                    </button>
                  )}
                </div>
              </form>
            )}
            <p role="status" className={s.status}>
              {message}
            </p>
          </section>
        </aside>
        <div className={s.main}>
          {unlocked &&
            ((busy && revision) ||
              job?.resumable ||
              job?.state === "running") && (
              <ResearchProgress
                traces={traces}
                symbols={shortlist}
                job={job}
                busy={busy}
              />
            )}
          {workspace && sampleView && (
            <section className={s.panel}>
              <span className={s.tag}>SHARED HISTORICAL RESEARCH</span>
              <p>
                Saved real Twelve Data and SEC evidence from an earlier local
                lab run. This is shared local reference material, separate from
                your account’s saved simulation results.
              </p>
            </section>
          )}
          {unlocked && visibleReport && !(busy && revision) && (
            <ResearchSummary
              discovery={discovery}
              study={result}
              job={job}
              expanded={expanded}
              onToggle={() => setExpanded(!expanded)}
            />
          )}
          <div
            id="expanded-research"
            className={s.main}
            hidden={!expanded || !unlocked}
          >
            {expanded && unlocked && (
              <>
                <section className={s.panel}>
                  <h2>Expanded Research</h2>
                  {result && (
                    <p>
                      Inspecting {result.input.symbol}. For multi-stock runs,
                      select a candidate below to review its evidence.
                    </p>
                  )}
                  <button
                    type="button"
                    className={s.quiet}
                    onClick={() => {
                      setExpanded(false);
                      document
                        .querySelector<HTMLButtonElement>(
                          'button[aria-controls="expanded-research"]',
                        )
                        ?.focus();
                    }}
                  >
                    Hide Expanded Research
                  </button>
                </section>
                {discovery && (
                  <DiscoveryResults
                    rows={discovery.rows}
                    result={discovery}
                    onSelect={(ticker) => {
                      const selected = discovery.reports.find(
                        (report) => report.input.symbol === ticker,
                      );
                      if (selected) setResult(selected);
                    }}
                  />
                )}
                {scan && (
                  <section className={s.panel}>
                    <h2>Opportunity screening</h2>
                    {scan.candidates.map((candidate) => (
                      <p key={candidate.symbol}>
                        {candidate.symbol} · Rank 1 of 1 · Score{" "}
                        {candidate.score.toFixed(2)} · 20-bar momentum{" "}
                        {candidate.momentum.toFixed(2)}% · Volatility{" "}
                        {candidate.volatility.toFixed(2)}%
                      </p>
                    ))}
                    {scan.excluded.map((item) => (
                      <p key={item.symbol}>
                        {item.symbol} · {item.reason}
                      </p>
                    ))}
                    <details>
                      <summary>Ranking methodology</summary>
                      <p>{scan.methodology}</p>
                    </details>
                  </section>
                )}

                {LIVE_STAGES.map((stage) => (
                  <section
                    className={s.panel}
                    key={stage}
                    id={`finding-${stage}`}
                  >
                    <h2>
                      {agentNames[stage]}
                      {result ? ` · ${result.input.symbol}` : ""}
                    </h2>
                    {!result?.traces.some((trace) => trace.stage === stage) && (
                      <p>No recorded attempt.</p>
                    )}
                    {result?.traces
                      .filter((trace) => trace.stage === stage)
                      .map((trace) => (
                        <TraceDetails
                          key={trace.attempt}
                          trace={trace}
                          finding={result.findings[stage]}
                          evidence={result.evidence}
                        />
                      ))}
                  </section>
                ))}
                <section className={s.panel}>
                  <h2>Backtesting and Evidence</h2>
                  {result ? (
                    <p>{result.report?.summary}</p>
                  ) : (
                    <p>No candidate evidence is available yet.</p>
                  )}
                </section>
                {result && (
                  <>
                    <section className={s.panel}>
                      <h2>Evidence and sources</h2>
                      {result.evidence.map((row) => (
                        <details key={row.id} id={`evidence-${row.id}`}>
                          <summary>{row.id.replaceAll("-", " ")}</summary>
                          <p>{row.text}</p>
                          <ul>
                            {row.sources.map((source) => (
                              <li key={source.id}>
                                {source.url ? (
                                  <a
                                    href={source.url}
                                    rel="noreferrer"
                                    target="_blank"
                                  >
                                    {source.title} ↗
                                  </a>
                                ) : (
                                  source.title
                                )}{" "}
                                · {source.date}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ))}
                      <h3>Missing information and limitations</h3>
                      <ul>
                        {result.missing.map((value) => (
                          <li key={value}>{value}</li>
                        ))}
                      </ul>
                    </section>
                    {result.report && (
                      <section className={s.panel}>
                        <h2>Market records</h2>
                        <details>
                          <summary>
                            Inspect the latest 10 completed daily bars
                          </summary>
                          <div className={s.tableWrap}>
                            <table aria-label="Recent daily OHLCV">
                              <thead>
                                <tr>
                                  <th>Date (New York)</th>
                                  <th>Open</th>
                                  <th>High</th>
                                  <th>Low</th>
                                  <th>Close</th>
                                  <th>Volume</th>
                                </tr>
                              </thead>
                              <tbody>
                                {result.report.series.bars
                                  .slice(-10)
                                  .reverse()
                                  .map((bar) => (
                                    <tr key={bar.date}>
                                      <td>{bar.date}</td>
                                      <td>{bar.open}</td>
                                      <td>{bar.high}</td>
                                      <td>{bar.low}</td>
                                      <td>{bar.close}</td>
                                      <td>{bar.volume ?? "Unavailable"}</td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        </details>
                      </section>
                    )}
                    {result.backtests.length > 0 && (
                      <section className={s.panel}>
                        <h2>Backtests reviewed by the agents</h2>
                        {result.backtests.map((test) => (
                          <p key={test.id}>
                            {test.id === "holdout" ? "Holdout" : "Exploration"}{" "}
                            · {test.start} to {test.end} ·{" "}
                            {test.returnPercent.toFixed(2)}% return ·{" "}
                            {test.drawdown.toFixed(2)}% max drawdown ·{" "}
                            {test.closedTrades} closed trades · USD{" "}
                            {test.fees.toFixed(2)} fees
                          </p>
                        ))}
                      </section>
                    )}
                    {result.report && (
                      <ReportView
                        key={result.runId}
                        report={result.report}
                        liveConfig={result.input.config}
                      />
                    )}
                  </>
                )}
                <section className={s.panel}>
                  <h2>Execution Details</h2>
                  {usage ? (
                    <p>
                      {usage.calls} model requests · {usage.inputTokens}{" "}
                      reported input tokens · {usage.outputTokens} reported
                      output tokens · USD {usage.estimatedUsd.toFixed(5)}{" "}
                      estimated. Actual billing may differ.
                    </p>
                  ) : (
                    <p>No metered usage recorded.</p>
                  )}
                  {result && (
                    <p>
                      Run <code className={s.runId}>{result.runId}</code>
                    </p>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </Root>
  );
}
