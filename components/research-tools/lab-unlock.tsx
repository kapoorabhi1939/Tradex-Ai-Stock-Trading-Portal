"use client";
import { useState, type FormEvent } from "react";
import s from "./tools.module.css";

export default function LabUnlock({ onReady }: { onReady: () => void }) {
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/agent-preview/live", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-TradeX-Agent-Lab": "1",
        },
        body: JSON.stringify({ action: "unlock", token }),
      });
      if (!response.ok)
        throw Error(
          "Local lab access was denied. Check the configured access token.",
        );
      onReady();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Access failed.");
    } finally {
      setToken("");
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className={s.controls}>
      <label>
        Local lab access token
        <input
          type="password"
          autoComplete="off"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          required
        />
      </label>
      <button className={s.primary} disabled={busy}>
        Unlock research tools
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
