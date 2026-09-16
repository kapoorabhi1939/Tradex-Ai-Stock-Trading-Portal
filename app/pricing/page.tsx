import Link from "next/link";
import { ArrowRight, CircleHelp } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/marketing-shell";
import { PlanBadge, PlanFeatures } from "@/components/product-surfaces";
import { plans } from "@/lib/plans";

export const metadata = { title: "Pricing" };

const comparisonRows = [
  ["Monthly AI forecasts", "2", "10", "40", "100"],
  [
    "Market coverage",
    "Equities",
    "Equities, ETFs, indexes",
    "Plus forex, crypto, commodities",
    "Full connected coverage",
  ],
  ["Active alerts", "5", "20", "100", "250"],
  ["Portfolio analytics", "Core", "Expanded", "Advanced", "Advanced"],
] as const;

export default function Pricing() {
  return (
    <main id="main-content" className="marketing-page">
      <MarketingHeader />
      <section className="pricing-hero">
        <p className="eyebrow">PRICING / PLANS</p>
        <h1>Start clear. Go deeper when you need to.</h1>
        <p>Choose the research depth that fits your market routine.</p>
      </section>
      <section className="pricing-grid" aria-label="Tradex plans">
        {plans.map((plan) => (
          <article
            className={
              "pricing-card " +
              ("recommended" in plan && plan.recommended ? "recommended" : "")
            }
            key={plan.name}
          >
            <div className="pricing-card-top">
              <PlanBadge plan={plan.name} />
              {"recommended" in plan && plan.recommended && (
                <span className="recommended-label">MOST POPULAR</span>
              )}
            </div>
            <h2>{plan.name}</h2>
            <p>{plan.audience}</p>
            <div className="plan-price-row">
              <strong className="plan-price">{plan.price}</strong>
              <span>{plan.period}</span>
            </div>
            <PlanFeatures features={plan.features} />
            <Link
              href={
                plan.name === "Free" ? "/signup" : `/signup?plan=${plan.key}`
              }
              className={"button " + (plan.name === "Free" ? "secondary" : "")}
            >
              {plan.name === "Free" ? "Get started" : `Choose ${plan.name}`}{" "}
              <ArrowRight size={15} />
            </Link>
          </article>
        ))}
      </section>
      <section className="plan-comparison">
        <div>
          <p className="eyebrow">PLAN COMPARISON</p>
          <h2>Built for every stage of your market routine.</h2>
        </div>
        <div className="comparison-row comparison-head" aria-hidden="true">
          <span>Feature</span>
          {plans.map((plan) => (
            <strong key={plan.key}>{plan.name}</strong>
          ))}
        </div>
        {comparisonRows.map(([label, ...values]) => (
          <div className="comparison-row" key={label}>
            <span>{label}</span>
            {values.map((value, index) => (
              <strong key={`${label}-${plans[index].key}`}>{value}</strong>
            ))}
          </div>
        ))}
      </section>
      <section className="pricing-faq">
        <CircleHelp size={22} />
        <div>
          <h2>How does billing work?</h2>
          <p>
            Every account starts on Free. Paid checkout is not enabled yet, so
            Plus, Pro and Elite describe the access model that will apply when
            billing launches.
          </p>
        </div>
      </section>
      <MarketingFooter />
    </main>
  );
}
