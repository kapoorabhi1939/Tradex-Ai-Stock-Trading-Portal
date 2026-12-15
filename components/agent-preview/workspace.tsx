"use client";
import Link from "next/link";
import { useState } from "react";
import AgentLab from "./lab";
import LiveLab from "./live-lab";
import { defaultDates } from "@/lib/agent-preview/live-contracts";
import type { LabResult } from "@/lib/agent-preview/contracts";
import s from "./lab.module.css";
import ExecutionHistory from "../research-tools/execution-history";

export default function AgentWorkspace({
  local,
  scanner = false,
  initialResult,
  hosted = false,
  sharedSamples = true,
}: {
  hosted?: boolean;
  sharedSamples?: boolean;
  local: boolean;
  scanner?: boolean;
  initialResult?: LabResult | null;
}) {
  const [mode, setMode] = useState<"archive" | "simulation">(
    scanner ? "simulation" : "archive",
  );
  if (hosted)
    return (
      <section className={s.lab + " " + s.embedded}>
        <div className={s.workspaceIntro}>
          <h1>{scanner ? "Market Scanner" : "Five-Agent Research"}</h1>
          <p>
            Restricted internal testing · synthetic prices and deterministic
            mock reasoning. Live providers and durable account research history
            are disabled. Results remain in this page until navigation or
            refresh.
          </p>
          <Link href="/strategies/algo">Trading terminal</Link>
        </div>
        <AgentLab embedded summarize endpoint="/api/research/agents/run" />
      </section>
    );
  return (
    <section className={s.lab + " " + s.embedded}>
      <div className={s.workspaceIntro}>
        <h1>{scanner ? "Market Scanner" : "AI Research Agents"}</h1>
        <p>
          Follow the five research roles, compare their evidence and inspect the
          strategy results.
        </p>
        <nav aria-label="Research workspace">
          <button
            type="button"
            className={mode === "archive" ? s.primary : s.quiet}
            aria-pressed={mode === "archive"}
            onClick={() => setMode("archive")}
          >
            Saved real research
          </button>
          <button
            type="button"
            className={mode === "simulation" ? s.primary : s.quiet}
            aria-pressed={mode === "simulation"}
            onClick={() => setMode("simulation")}
          >
            Fixture simulation
          </button>
          <Link href="/research/indices">Index forecasting</Link>
          <Link href="/strategies/algo">Trading terminal</Link>
        </nav>
      </div>
      {!local ? (
        <section className={s.panel}>
          <h2>Research execution is restricted</h2>
          <p>
            These tools require an approved server configuration and an authorized
            testing account. Provider execution and commercial data display
            require separate approval. Your account&apos;s other features remain available.
          </p>
        </section>
      ) : mode === "archive" ? (
        <LiveLab
          workspace
          sharedSamples={sharedSamples}
          dates={defaultDates()}
          status={{ enabled: false, missing: [], configurationValid: true }}
        />
      ) : (
        <AgentLab
          embedded
          endpoint="/api/research/agents/run"
          initialResult={initialResult}
        />
      )}
      {local && !hosted && <ExecutionHistory tools={["fixture", "study", "discovery"]} />}
    </section>
  );
}
