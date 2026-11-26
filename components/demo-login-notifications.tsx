"use client";
import { useState } from "react";
import { usePreview, updatePreview } from "@/lib/demo-preview/store";
import {
  maySimulateLogin,
  simulateLoginEvent,
} from "@/lib/demo-preview/login-events";
import { Panel } from "./ui";
export function DemoLoginNotifications() {
  const snapshot = usePreview();
  const [notice, setNotice] = useState("");
  if (!snapshot)
    return <p role="status">Loading simulated notification history…</p>;
  function simulate() {
    const now = Date.now();
    if (!snapshot || !maySimulateLogin(snapshot.data.loginEvents, now)) {
      setNotice("Wait five seconds before simulating another login.");
      return;
    }
    updatePreview({
      type: "simulate-login",
      event: simulateLoginEvent(crypto.randomUUID(), now),
    });
    setNotice(
      "Simulated login event recorded. No user was signed in and no message was sent.",
    );
  }
  return (
    <Panel>
      <p className="preview-disclosure">
        <strong>SIMULATED NOTIFICATIONS.</strong> These are fictional events,
        not real login history. Both channels are simulated; no email or
        WhatsApp recipient is contacted. The real server pipeline is disabled by
        default.
      </p>
      <div className="preview-controls">
        <button className="button" onClick={simulate}>
          Simulate successful login
        </button>
      </div>
      {notice && (
        <p role="status" className="form-message">
          {notice}
        </p>
      )}
      <div className="preview-notification-list">
        {snapshot.data.loginEvents.map((e) => (
          <article key={e.id}>
            <div>
              <strong>{e.user}</strong>
              <p>{e.event}</p>
              <time dateTime={e.time}>
                {new Date(e.time).toLocaleString("en-US", {
                  timeZone: "America/New_York",
                })}{" "}
                ET
              </time>
            </div>
            <div>
              <span>Email</span>
              <strong className="preview-demo-label">{e.email}</strong>
            </div>
            <div>
              <span>WhatsApp</span>
              <strong className="preview-demo-label">{e.whatsapp}</strong>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
