"use client";
import { useCallback, useEffect, useState } from "react";
import type { HistoryEntry, HistoryItem, ResearchTool } from "@/lib/research-storage";
import s from "./tools.module.css";

export default function ExecutionHistory({ tools, refreshKey }: { tools?: ResearchTool[]; refreshKey?: unknown }) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [entry, setEntry] = useState<HistoryEntry | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (signal?: AbortSignal) => {
      const response = await fetch("/api/research/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"action":"list"}', signal });
      if (!response.ok) throw Error("Saved history is unavailable for this account or server configuration.");
      const data = await response.json();
      return data.items as HistoryItem[];
  }, []);
  useEffect(() => {
    const c = new AbortController();
    void load(c.signal).then(next => { if (!c.signal.aborted) { setItems(next); setMessage(""); } })
      .catch(() => { if (!c.signal.aborted) setMessage("Saved history is unavailable for this account or server configuration."); });
    return () => c.abort();
  }, [load, refreshKey]);
  async function open(item: HistoryItem) {
    setBusy(true);
    try {
      const response = await fetch("/api/research/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "get", tool: item.tool, id: item.id }) });
      if (!response.ok) throw Error("This saved result could not be opened.");
      setEntry(await response.json());
    } catch { setMessage("This saved result could not be opened."); } finally { setBusy(false); }
  }
  return <section className={s.panel} aria-label="Private execution history">
    <h2>Saved execution history</h2>
    <p>Private to your account. Up to 20 results per tool are retained. Checkpoints are saved separately; reopening history never starts a provider call.</p>
    <button type="button" onClick={() => void load().then(next => { setItems(next); setMessage(""); }).catch(() => setMessage("History unavailable."))} disabled={busy}>Refresh history</button>
    {message && <p role="status">{message}</p>}
    {!items.length && !message && <p>No saved runs yet.</p>}
    <ul>{items.filter(item => !tools || tools.includes(item.tool)).map(item => <li key={item.id}>
      <button type="button" disabled={busy} onClick={() => void open(item)}>{item.label} · {item.simulated ? "Simulation" : "Provider research"} · {new Date(item.createdAt).toLocaleString()}</button>
    </li>)}</ul>
    {entry && <details open><summary>{entry.label} · {entry.simulated ? "Synthetic simulation" : "Saved research"}</summary>
      <button type="button" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(entry, null, 2)], { type: "application/json" }));
        const a = document.createElement("a"); a.href = url; a.download = "tradex-" + entry.tool + "-" + entry.id + ".json"; a.click(); URL.revokeObjectURL(url);
      }}>Download result JSON</button>
      <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 480, overflow: "auto" }}>{JSON.stringify(entry.result, null, 2)}</pre>
    </details>}
  </section>;
}
