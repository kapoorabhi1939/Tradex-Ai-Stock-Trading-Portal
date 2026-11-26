"use client";
import Link from "next/link";
import { plans } from "@/lib/plans";
import { usePreview, updatePreview } from "@/lib/demo-preview/store";
import { Panel } from "./ui";
export function DemoPlans() {
  const snapshot = usePreview();
  if (!snapshot) return <p role="status">Loading sample membership…</p>;
  return (
    <>
      <p className="preview-disclosure">
        SIMULATED MEMBERSHIP · Current preview:{" "}
        <strong>{snapshot.data.demoPlan === "plus" ? "Plus" : "Free"}</strong>.
        Prices and benefits below reuse the configured product plans. No
        checkout, subscription change or payment is performed.
      </p>
      <div className="preview-plan-grid">
        {plans.map((plan) => (
          <Panel key={plan.key}>
            <p className="eyebrow">{plan.name}</p>
            <h2>
              {plan.price}
              <small> / month</small>
            </h2>
            <p>{plan.audience}</p>
            <ul>
              {plan.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {plan.key === "free" || plan.key === "plus" ? (
              <button
                className="button secondary"
                disabled={snapshot.data.demoPlan === plan.key}
                onClick={() =>
                  updatePreview({
                    type: "demo-plan",
                    plan: plan.key as "free" | "plus",
                  })
                }
              >
                {snapshot.data.demoPlan === plan.key
                  ? "Current demo plan"
                  : "Use " + plan.name + " in preview"}
              </button>
            ) : (
              <p className="muted">
                Informational plan. Plan simulation supports Free and Plus.
              </p>
            )}
          </Panel>
        ))}
      </div>
      <Link href="/pricing" prefetch={false} className="text-link">
        Open public informational pricing →
      </Link>
    </>
  );
}
