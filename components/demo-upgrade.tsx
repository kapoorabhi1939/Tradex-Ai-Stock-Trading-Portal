"use client";
import Link from "next/link";
import { useRef, useEffect, useState } from "react";
import { plans } from "@/lib/plans";
import { mayShowUpgrade, recordUpgrade } from "@/lib/demo-preview/upgrade";
import { usePreview, updatePreview } from "@/lib/demo-preview/store";

const plus = plans.find((p) => p.key === "plus")!;
export function DemoUpgrade() {
  const snapshot = usePreview();
  const [open, setOpen] = useState(false),
    [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const free = snapshot?.data.demoPlan === "free";
  useEffect(() => {
    if (open && free) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open, free]);
  function request() {
    if (!snapshot || !free) return;
    const now = Date.now();
    if (
      !mayShowUpgrade(snapshot.data.demoPlan, snapshot.data.promptHistory, now)
    ) {
      setNotice(
        "Upgrade reminders are paused. You can still view plans below.",
      );
      return;
    }
    updatePreview({
      type: "prompt-history",
      history: recordUpgrade(snapshot.data.promptHistory, now),
    });
    setOpen(true);
    setNotice("");
  }
  return free ? (
    <div className="preview-plan-gate">
      <p className="eyebrow">FREE PLAN PREVIEW</p>
      <h2>Explore the configured Plus research benefits.</h2>
      <p>
        Tradex Insights is listed in Plus. This prompt demonstrates an upgrade
        journey; Daily Calls are not described as a Plus entitlement. No
        subscription or payment is changed.
      </p>
      <div className="preview-controls">
        <button ref={trigger} className="button" onClick={request}>
          Explore Plus
        </button>
        <Link
          className="button secondary"
          href="/demo?mode=member&section=plans"
          prefetch={false}
        >
          View Plans
        </Link>
      </div>
      {notice && <p role="status">{notice}</p>}
      <small>
        At most one prompt per 24 hours and three per seven days in this
        browser. Escape or Not now dismisses it.
      </small>
      <dialog
        ref={dialog}
        className="upgrade-dialog"
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
        aria-labelledby="upgrade-title"
      >
        <p className="eyebrow">LOCAL PLAN PREVIEW</p>
        <h2 id="upgrade-title">More research context with Plus.</h2>
        <p>{plus.price} / month · configured plan benefits</p>
        <ul>
          {plus.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p>
          External forecasts depend on connected providers and availability.
          This local preview does not collect payments.
        </p>
        <div className="preview-controls">
          <Link
            className="button"
            href="/demo?mode=member&section=plans"
            prefetch={false}
          >
            View Plus Plans
          </Link>
          <button
            className="button secondary"
            onClick={() => dialog.current?.close()}
          >
            Not now
          </button>
        </div>
      </dialog>
    </div>
  ) : null;
}
