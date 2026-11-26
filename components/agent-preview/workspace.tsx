"use client";
import Link from "next/link";
import { useState } from "react";
import AgentLab from "./lab";
import LiveLab from "./live-lab";
import { defaultDates } from "@/lib/agent-preview/live-contracts";
import type { LabResult } from "@/lib/agent-preview/contracts";
import s from "./lab.module.css";

export default function AgentWorkspace({
  local,
  scanner = false,
  initialResult,
  hosted = false,
}: {
  hosted?: boolean;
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
          <h2>Research execution awaits deployment approval</h2>
          <p>
            These account research tools currently run only in the authenticated
            local application. Live provider execution and commercial data
            display require separate approval.
          </p>
        </section>
      ) : mode === "archive" ? (
        <LiveLab
          workspace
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
    </section>
  );
}
