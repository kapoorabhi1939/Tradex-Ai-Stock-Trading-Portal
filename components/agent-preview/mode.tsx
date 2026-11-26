"use client";
import { useState } from "react";
import AgentLab from "./lab";
import LiveLab from "./live-lab";
import IndexLab from "../research-tools/index-lab";
import s from "./lab.module.css";

export default function ResearchModes({
  status,
  dates,
}: {
  status: { enabled: boolean; missing: string[]; configurationValid: boolean };
  dates: { start: string; end: string };
}) {
  const [mode, setMode] = useState<"demo" | "stock" | "index">("demo");
  return (
    <div className={s.lab}>
      <nav className={s.modeNav} aria-label="Research mode">
        <button
          type="button"
          className={mode === "demo" ? s.primary : s.quiet}
          aria-pressed={mode === "demo"}
          onClick={() => setMode("demo")}
        >
          Demo
        </button>
        <button
          type="button"
          className={mode === "stock" ? s.primary : s.quiet}
          aria-pressed={mode === "stock"}
          onClick={() => setMode("stock")}
        >
          Live Research
        </button>
        <button
          type="button"
          className={mode === "index" ? s.primary : s.quiet}
          aria-pressed={mode === "index"}
          onClick={() => setMode("index")}
        >
          Index Forecast
        </button>
      </nav>
      {mode === "stock" ? (
        <LiveLab status={status} dates={dates} />
      ) : mode === "index" ? (
        <IndexLab preview />
      ) : (
        <AgentLab />
      )}
    </div>
  );
}
