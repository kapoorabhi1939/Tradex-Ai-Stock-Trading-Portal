import {
  UNAVAILABLE,
  type AgentFinding,
  type EvidenceItem,
  type LiveTrace,
  type LiveStage,
} from "@/lib/agent-preview/live-contracts";
import s from "./lab.module.css";

export const agentNames: Record<LiveStage, string> = {
  scanner: "Market Scanner",
  technical: "Technical Analyst",
  research: "Company Research",
  risk: "Risk Analyst",
  coordinator: "Research Coordinator",
};

export default function TraceDetails({
  trace,
  finding,
  evidence,
}: {
  trace: LiveTrace;
  finding?: AgentFinding;
  evidence: EvidenceItem[];
}) {
  const byId = new Map(evidence.map((item) => [item.id, item]));
  return (
    <details className={s.traceDetails}>
      <summary>
        {agentNames[trace.stage]} · Attempt {trace.attempt} · {trace.status}
      </summary>
      <h3>Inputs</h3>
      {trace.input ? (
        <>
          <p>
            {trace.input.symbol} · Evidence cutoff {trace.input.cutoff}
          </p>
          <p>{trace.input.instructions}</p>
          <p>Available tools: {trace.input.tools.join(", ")}</p>
          <details>
            <summary>Validated context and earlier findings</summary>
            <pre>{trace.input.context}</pre>
          </details>
        </>
      ) : (
        <p>The agent did not reach model input preparation.</p>
      )}
      <h3>Tool calls ({trace.tools.length})</h3>
      {trace.tools.length ? (
        <ol>
          {trace.tools.map((tool, index) => (
            <li key={`${tool.callId}-${index}`}>
              <strong>
                {tool.name} · {tool.status}
              </strong>
              <p>
                Arguments <code>{JSON.stringify(tool.arguments ?? {})}</code> ·{" "}
                {Math.round(tool.durationMs)} ms
              </p>
              {tool.startedAt && (
                <p>
                  {tool.startedAt} → {tool.endedAt}
                </p>
              )}
              {[...new Set(tool.evidenceIds)].map((id) => (
                <p key={id}>
                  <a href={`#evidence-${id}`}>{id}</a> {byId.get(id)?.text}
                </p>
              ))}
              {tool.sources?.map((source) => (
                <p key={source.id}>
                  {source.url ? (
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.title} ↗
                    </a>
                  ) : (
                    source.title
                  )}{" "}
                  · {source.date}
                </p>
              ))}
            </li>
          ))}
        </ol>
      ) : (
        <p>No tool calls recorded.</p>
      )}
      <h3>Structured output</h3>
      {finding && trace.status === "completed" ? (
        <>
          <p>
            {finding.assessment} · {finding.uncertainty} uncertainty
          </p>
          <ul>
            {finding.evidenceIds.map((id) => (
              <li key={id}>
                <a href={`#evidence-${id}`}>{id}</a> {byId.get(id)?.text}
              </li>
            ))}
          </ul>
          {finding.missingIds.map((id) => (
            <p key={id}>{UNAVAILABLE[id]}</p>
          ))}
          <details>
            <summary>Structured result JSON</summary>
            <pre>{JSON.stringify(finding, null, 2)}</pre>
          </details>
        </>
      ) : (
        <p>{trace.error ?? "No validated conclusion yet."}</p>
      )}
      <h3>OpenAI Responses usage</h3>
      <p>
        {trace.providerModels?.join(", ") || trace.model} · {trace.usage.calls}{" "}
        model calls · {trace.usage.inputTokens} input /{" "}
        {trace.usage.outputTokens} output tokens · USD{" "}
        {trace.usage.estimatedUsd.toFixed(6)} estimated
      </p>
      {trace.startedAt && (
        <p>
          {trace.startedAt} → {trace.endedAt ?? "Running"}
          {trace.endedAt
            ? ` · ${((Date.parse(trace.endedAt) - Date.parse(trace.startedAt)) / 1000).toFixed(1)} s`
            : ""}
        </p>
      )}
    </details>
  );
}
