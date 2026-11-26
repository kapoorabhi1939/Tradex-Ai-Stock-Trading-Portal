import Link from "next/link";
import { PageHeading, Panel } from "@/components/ui";
import { PlanBadge, PlanFeatures } from "@/components/product-surfaces";
import { plans } from "@/lib/plans";
import { getUserPlan, getBillingHistory } from "@/lib/membership/server";
export const metadata = { title: "Plans & Membership" };
export default async function Plans() {
  const [membership, transactions] = await Promise.all([
    getUserPlan(),
    getBillingHistory(),
  ]);
  return (
    <>
      <PageHeading
        eyebrow="PLANS & MEMBERSHIP"
        title="Choose your research depth."
        description="Your real account membership controls access. Preview plan switching never changes this account."
      />
      <Panel>
        <p>
          Current plan: <strong>{membership.plan.toUpperCase()}</strong> ·{" "}
          {membership.status}
        </p>
        <p>
          These are the current configured USD prices. Paid checkout and PayPal
          are not enabled; no payment or plan change can be made here.
        </p>
        <Link className="text-link" href="/settings#billing">
          Account and billing history →
        </Link>
      </Panel>
      <div className="integration-plan-grid">
        {plans.map((plan) => (
          <Panel key={plan.key}>
            <PlanBadge plan={plan.name} />
            <h2>
              {plan.price}
              <small> / month</small>
            </h2>
            <p>{plan.audience}</p>
            <PlanFeatures features={plan.features} />
            <p>
              {membership.plan === plan.key
                ? "Your current membership"
                : "Paid activation unavailable"}
            </p>
          </Panel>
        ))}
      </div>
      <Panel>
        <h2>Billing history</h2>
        {!transactions.length ? (
          <p>No recorded transactions. No example payments are shown.</p>
        ) : (
          transactions.map((t) => (
            <p key={t.id}>
              {new Date(t.createdAt).toLocaleDateString("en-US")} · {t.plan} · $
              {(t.amountCents / 100).toFixed(2)} USD · {t.status}
            </p>
          ))
        )}
      </Panel>
    </>
  );
}
