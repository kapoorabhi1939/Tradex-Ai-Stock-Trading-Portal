"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PlanName } from "@/lib/plans";
import { plans } from "@/lib/plans";
import {
  mayShowUpgrade,
  recordUpgrade,
  type PromptHistory,
} from "@/lib/upgrade-policy";
const plus = plans.find((p) => p.key === "plus")!;
export function MemberUpgrade({
  plan,
  accountId,
}: {
  plan: PlanName;
  accountId: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (open && plan === "Free") dialog.current?.showModal();
    else dialog.current?.close();
  }, [open, plan]);
  if (plan !== "Free") return null;
  function request() {
    const key = "tradex.upgrade-reminders.v1." + accountId;
    let history: PromptHistory = { shownAt: [] };
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (saved && Array.isArray(saved.shownAt))
        history = {
          shownAt: saved.shownAt.filter(
            (t: unknown) => typeof t === "number" && Number.isFinite(t),
          ),
        };
    } catch {
      /* Optional reminder preferences only, never authentication or membership. */
    }
    const now = Date.now();
    if (!mayShowUpgrade("free", history, now)) {
      setNotice("Upgrade reminders are paused. Plans are always available.");
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(recordUpgrade(history, now)));
    } catch {
      setNotice("Reminder preferences cannot be saved in this browser.");
    }
    setOpen(true);
  }
  return (
    <aside className="upgrade-prompt">
      <div>
        <strong>Explore more research context with Plus.</strong>
        <p>
          Your account is on Free. Compare configured benefits; paid checkout is
          not enabled.
        </p>
        {notice && <p role="status">{notice}</p>}
      </div>
      <div className="preview-controls">
        <button
          ref={trigger}
          className="button secondary small-button"
          onClick={request}
        >
          Explore Plus
        </button>
        <Link className="text-link" href="/plans">
          View plans
        </Link>
      </div>
      <dialog
        ref={dialog}
        className="upgrade-dialog"
        aria-labelledby="member-upgrade-title"
        onCancel={() => setOpen(false)}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
      >
        <p className="eyebrow">YOUR FREE MEMBERSHIP</p>
        <h2 id="member-upgrade-title">More research context with Plus.</h2>
        <p>{plus.price} per month · current configured pricing</p>
        <ul>
          {plus.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p>
          Provider access depends on availability and connected services. No
          subscription changes or payment will be made here.
        </p>
        <div className="preview-controls">
          <Link className="button" href="/plans" onClick={() => setOpen(false)}>
            Explore Plus plans
          </Link>
          <button
            className="button secondary"
            onClick={() => dialog.current?.close()}
          >
            Not now
          </button>
        </div>
      </dialog>
    </aside>
  );
}
