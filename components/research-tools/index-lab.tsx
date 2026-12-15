"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  INDEXES,
  type IndexForecast,
  type IndexId,
} from "@/lib/index-forecast/contracts";
import LabUnlock from "./lab-unlock";
import s from "./tools.module.css";
import ExecutionHistory from "./execution-history";

const number = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export default function IndexLab({ preview = false, embedded = false, savedAvailable = false, marketAllowed = true, simulation = false }: { preview?: boolean; embedded?: boolean; savedAvailable?: boolean; marketAllowed?: boolean; simulation?: boolean }) {
  const [index, setIndex] = useState<IndexId>("SPX");
  const [mode, setMode] = useState<"direct" | "proxy">(preview ? "direct" : "proxy");
  const [source, setSource] = useState<"live" | "saved" | "fixture">(
    simulation ? "fixture" : preview || savedAvailable ? "saved" : "live",
  );
  const [review, setReview] = useState(false);
  const [ready, setReady] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [report, setReport] = useState<IndexForecast | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [resumable, setResumable] = useState(false);
  const endpoint = preview ? "/api/agent-preview/index" : "/api/index-forecast";
  useEffect(() => {
    if (!preview) return;
    const controller = new AbortController();
    void fetch("/api/agent-preview/live", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TradeX-Agent-Lab": "1",
      },
      body: '{"action":"session"}',
      signal: controller.signal,
    })
      .then((response) => {
        if (response.ok && !controller.signal.aborted) setReady(true);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [preview]);
  async function request(action: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TradeX-Agent-Lab": "1",
        },
        body: JSON.stringify(
          preview
            ? {
                action,
                revision,
                input: { index, mode, source, review },
              }
            : { index, mode, source, review: false },
        ),
      });
      const data = await response.json();
      if (response.status === 401) setReady(false);
      if (!response.ok) {
        if (preview && review)
          setMessage("Open the saved agent review to recover completed work.");
        throw Error(
          data.error ?? data.message ?? "The forecast could not complete.",
        );
      }
      if (action === "status") {
        if (!data.job) throw Error("No saved agent review exists.");
        setRevision(data.job.revision);
        setResumable(data.job.resumable && data.job.state !== "running");
        if (data.result) setReport(data.result);
        setMessage(data.job.reason ?? "Saved agent review opened.");
      } else {
        setReport(data);
        setResumable(false);
        if (preview && review)
          setMessage(
            "The baseline is saved. Open the saved review to check progress and resume if necessary.",
          );
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Forecast unavailable.",
      );
    } finally {
      setBusy(false);
    }
  }
  const Container = embedded ? "section" : "main";
  return (
    <Container className={s.tool + (embedded ? " " + s.embedded : "")} id={embedded ? undefined : "main-content"}>
      <header className={s.header}>
        <div>
          <span className={s.eyebrow}>TRADEX · MARKET RESEARCH</span>
          <h1>Index Closing Forecast</h1>
          <p>
            Follow the major U.S. benchmarks with a traceable closing-price
            estimate.
          </p>
        </div>
        <span className={s.badge}>Experimental research</span>
        {embedded && <nav className={s.workspaceLinks} aria-label="Research tools"><Link href="/research/agents">AI Research Agents</Link><Link href="/strategies">Python Strategy Lab</Link></nav>}
      </header>
      <div className={s.layout}>
        <aside className={s.panel}>
          <h2>Forecast settings</h2>
          {!ready && preview ? (
            <LabUnlock onReady={() => setReady(true)} />
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void request(
                  preview ? (review ? "start" : "baseline") : "forecast",
                );
              }}
            >
              <fieldset className={s.controls} disabled={busy}>
                <Link href={preview ? "/agent-preview" : "/research"}>
                  Individual stock research
                </Link>
                <label>
                  Index
                  <select
                    value={index}
                    onChange={(event) =>
                      setIndex(event.target.value as IndexId)
                    }
                  >
                    {Object.entries(INDEXES).map(([id, item]) => (
                      <option key={id} value={id}>
                        {item.name} ({id})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Instrument mode
                  <select
                    value={mode}
                    onChange={(event) =>
                      setMode(event.target.value as typeof mode)
                    }
                  >
                    <option value="direct">Direct index level</option>
                    <option value="proxy">
                      Explicit ETF proxy ({INDEXES[index].proxy})
                    </option>
                  </select>
                </label>
                {mode === "direct" ? (
                  <p className={s.notice}>
                    Direct index data unavailable. No matching U.S. index
                    listing has been verified. Choose {INDEXES[index].proxy} ETF
                    proxy research to forecast its share price.
                  </p>
                ) : (
                  <p className={s.notice}>
                    {INDEXES[index].proxy} is an ETF. The estimate is in USD per
                    share and represents the ETF’s closing price.
                  </p>
                )}
                {(preview || savedAvailable || simulation) && (
                  <label>
                    Data source
                    <select
                      value={source}
                      onChange={(event) =>
                        setSource(event.target.value as typeof source)
                      }
                    >
                      {simulation && <option value="fixture">Synthetic simulation · no market data or paid calls</option>}
                      {(preview || savedAvailable) && <option value="saved">
                        Saved real ETF snapshot · historical demonstration
                      </option>}
                      {marketAllowed && <option value="live">
                        Latest provider observations · uses credits
                      </option>}
                    </select>
                  </label>
                )}
                {preview && (
                  <label className={s.checkbox}>
                    <input
                      type="checkbox"
                      checked={review}
                      onChange={(event) => setReview(event.target.checked)}
                    />
                    Include metered OpenAI review by the five research agents
                  </label>
                )}
                <button className={s.primary} disabled={busy}>
                  {busy ? "Calculating…" : "Forecast Closing Price"}
                </button>
                {preview && (
                  <button
                    type="button"
                    className={s.quiet}
                    onClick={() => void request("status")}
                  >
                    Open saved agent review
                  </button>
                )}
                {resumable && (
                  <button
                    type="button"
                    className={s.quiet}
                    onClick={() => void request("resume")}
                  >
                    Resume Research
                  </button>
                )}
              </fieldset>
            </form>
          )}
          <p role="status">{message}</p>
          <p>
            Quantitative reviews use the calculated observations. Optional
            OpenAI reviews retain the numerical baseline and existing spending
            limits.
          </p>
          {!preview && <p className={s.notice}>OpenAI agent review is not enabled in this workspace. The five review panels summarize calculated evidence; no model request is made.</p>}
        </aside>
        <div className={s.main}>
          {!report ? (
            <section className={`${s.panel} ${s.empty}`}>
              <h2>A closing estimate with evidence</h2>
              <p>
                Select a verified ETF proxy to see the target market session,
                observed price, quantitative baseline, historical error range
                and five research reviews.
              </p>
              <p>
                Saved snapshots support a repeatable historical demonstration
                without a new provider call.
              </p>
            </section>
          ) : report.status === "unavailable" ? (
            <section className={s.panel}>
              <h2>Forecast unavailable</h2>
              <p>{report.reason}</p>
            </section>
          ) : (
            <>
              <section className={s.panel} aria-label="Closing forecast report">
                <span className={s.badge}>
                  {report.source === "fixture" ? "SYNTHETIC SIMULATION · no provider data" : report.source === "saved"
                    ? "Historical demonstration · saved real data"
                    : "Provider-backed observations"}
                </span>
                <h2>
                  {INDEXES[report.index].name} · {report.instrument?.symbol} ETF
                  proxy
                </h2>
                <p>
                  {report.instrument?.name} · {report.instrument?.exchange} /{" "}
                  {report.instrument?.mic} · USD per share
                </p>
                <p>
                  Target regular-session close · {report.target?.date} at{" "}
                  {report.target &&
                    new Intl.DateTimeFormat("en-US", {
                      timeZone: "America/New_York",
                      timeStyle: "short",
                    }).format(new Date(report.target.close))}{" "}
                  New York
                </p>
                <h3>{report.source === "fixture" ? "Simulated ETF closing price" : "Estimated ETF closing price"}</h3>
                <div className={s.forecastPrice}>
                  USD {number(report.estimate!.close)}
                </div>
                <p>
                  {report.estimate!.points >= 0 ? "+" : ""}
                  {number(report.estimate!.points)} USD ·{" "}
                  {report.estimate!.percent.toFixed(3)}% · Expected direction{" "}
                  {report.estimate!.direction}
                </p>
                <dl className={s.metrics}>
                  <div>
                    <dt>{report.source === "fixture" ? "Last simulated observation" : "Latest verified observation"}</dt>
                    <dd>{number(report.observation!.level)}</dd>
                  </div>
                  <div>
                    <dt>Historical residual range</dt>
                    <dd>
                      {number(report.estimate!.lower)}–
                      {number(report.estimate!.upper)}
                    </dd>
                  </div>
                  <div>
                    <dt>Rolling evaluation samples</dt>
                    <dd>{report.evaluation?.samples}</dd>
                  </div>
                </dl>
                <p>
                  Observation · {report.observation?.timestamp} ·{" "}
                  {report.observation?.kind} ·{" "}
                  {report.observation?.ageMinutes.toFixed(1)} minutes old at
                  calculation
                </p>
                <p>
                  Generated · {report.generatedNewYork} · {report.source === "fixture" ? "Synthetic scenario timestamp" : "Twelve Data snapshot retrieved"} {report.instrument?.retrievedAt}
                </p>
                <p className={s.notice}>
                  Experimental estimate. The interval is based on historical
                  daily errors, with an assumed intraday scaling. No validated
                  intraday coverage or confidence percentage is available.
                </p>
              </section>
              <section className={s.panel}>
                <h2>
                  {report.traces.length
                    ? "Five-agent research review"
                    : "Evidence for the five research roles"}
                </h2>
                <p>
                  {report.traces.length
                    ? "OpenAI agent review was requested. Completed and incomplete attempts appear below."
                    : "Calculated evidence is organized by research role. OpenAI review has not been run for this report."}
                </p>
                {report.agents.map((agent) => (
                  <details key={agent.stage}>
                    <summary>
                      {agent.title} · {agent.status}
                    </summary>
                    <ul>
                      {agent.findings.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </details>
                ))}
              </section>
              <section className={s.panel}>
                <h2>Evidence and validation</h2>
                <details>
                  <summary>
                    Forecast calculation and rolling historical evaluation
                  </summary>
                  <p>{report.method?.formula}</p>
                  <p>{report.method?.interval}</p>
                  <p>
                    One-session-ahead mean absolute percentage error · model{" "}
                    {report.evaluation?.forecastMaePercent.toFixed(3)}% ·
                    last-price baseline{" "}
                    {report.evaluation?.naiveMaePercent.toFixed(3)}%
                  </p>
                  <p>
                    {report.evaluation?.from} through{" "}
                    {report.evaluation?.through}. Each prediction uses only
                    preceding returns. This evaluation covers daily historical
                    forecasts.
                  </p>
                </details>
                <details>
                  <summary>Technical observations</summary>
                  <dl className={s.metrics}>
                    {Object.entries(report.indicators ?? {}).map(
                      ([key, value]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>
                            {value === null ? "Unavailable" : value.toFixed(2)}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                </details>
                <details>
                  <summary>Risks and limitations</summary>
                  <ul>
                    {report.limitations.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </details>
                {!!report.traces.length && (
                  <details>
                    <summary>Agent execution details</summary>
                    {report.traces.map((trace) => (
                      <article key={trace.stage + trace.attempt}>
                        <h3>
                          {trace.stage} · {trace.status} · Attempt{" "}
                          {trace.attempt}
                        </h3>
                        <p>{trace.error}</p>
                        <p>
                          {trace.usage.calls} model calls ·{" "}
                          {trace.usage.inputTokens} input tokens ·{" "}
                          {trace.usage.outputTokens} output tokens · USD{" "}
                          {trace.usage.estimatedUsd.toFixed(5)} estimated
                        </p>
                        <p>{trace.input?.instructions}</p>
                        {trace.tools.map((tool) => (
                          <p key={tool.callId}>
                            {tool.name} · {tool.status} ·{" "}
                            {tool.evidenceIds.join(", ")}
                          </p>
                        ))}
                      </article>
                    ))}
                  </details>
                )}
              </section>
            </>
          )}
        </div>
      </div>
      {embedded && <ExecutionHistory tools={["index"]} refreshKey={report} />}
    </Container>
  );
}
