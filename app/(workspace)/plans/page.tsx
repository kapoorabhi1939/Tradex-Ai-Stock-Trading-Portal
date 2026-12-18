import Link from "next/link";
import { PageHeading, Panel } from "@/components/ui";
import { PlanBadge, PlanFeatures } from "@/components/product-surfaces";
import { plans } from "@/lib/plans";
import { getUserPlan, getBillingHistory } from "@/lib/membership/server";
export const metadata = { title: "Plans & Membership" };
export default async function Plans({ searchParams }: {searchParams:Promise<{focus?:string}>}) {
  const { focus } = await searchParams;
  const [membership, transactions] = await Promise.all([
    getUserPlan(),
    getBillingHistory(),
  ]);
  return (
    <>
      <PageHeading
        eyebrow="PLANS & MEMBERSHIP"
        title="Choose your research depth."
        description="Prices in USD. Online upgrades are currently unavailable."
      />
      <Panel>
        <p>Current access · <strong>{membership.plan.toUpperCase()}</strong></p>
        {membership.billingPlan !== membership.plan && <p>Your previous membership is no longer active.</p>}
        <p>Paused alerts count toward your total. Monthly forecasts are shared across external models. Research availability varies by symbol and feature.</p>
        <Link className="text-link" href="/settings#billing">
          Account and billing history →
        </Link>
      </Panel>
      <div className="integration-plan-grid">
        {plans.map((plan) => (
          <article className="panel" data-focused={focus === plan.key} id={plan.key} key={plan.key}>
            <PlanBadge plan={plan.name} />
            {focus === plan.key && membership.plan !== plan.key && <p>Online upgrades are currently unavailable. <Link className="text-link" href="/support">Ask about {plan.name} →</Link></p>}
            <h2>
              {plan.price}
              <small> / month</small>
            </h2>
            <p>{plan.audience}</p>
            <PlanFeatures features={plan.features} />
            {membership.plan === plan.key && <strong>Your current membership</strong>}
          </article>
        ))}
      </div>
      <Panel>
        <h2>Billing history</h2>
        {!transactions.length ? (
          <p>No transactions yet.</p>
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
