import Link from "next/link";
import { validInternalPreview } from "@/lib/internal-testing";
import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/membership/server";
import {
  indexResearchAllowed,
  localSavedSourcesAllowed,
} from "@/lib/research-entitlements";
import { LockedFeature } from "@/components/product-surfaces";
import { PageHeading, Panel } from "@/components/ui";
import IndexLab from "@/components/research-tools/index-lab";
import { accountResearchLocal } from "@/lib/agent-preview/account-access";
import { hostedResearchConfigured, hostedMarketExecutionAllowed } from "@/lib/hosted-research-policy";

export const metadata = { title: "Index Closing Forecast" };

export default async function IndexResearch() {
  await requireUser();
  if (process.env.TRADEX_RESEARCH_RUNTIME === "self-hosted" && !(await accountResearchLocal()))
    return <Panel><h1>Index Forecasting</h1><p>Restricted to authorized internal testers. Your other account features remain available.</p></Panel>;
  const membership = await getUserPlan();
  if (!indexResearchAllowed(membership.plan)) {
    return (
      <>
        <PageHeading
          eyebrow="RESEARCH / INDEX FORECAST"
          title="Explore the U.S. benchmarks."
          description="ETF proxy closing-price research is available with Plus, Pro or Elite."
        />
        <LockedFeature title="ETF and index research" plan="Plus">
          Your current membership includes equity research and the synthetic
          trading simulator.
        </LockedFeature>
        <Link className="text-link" href="/strategies/algo">
          Open the trading simulator →
        </Link>
      </>
    );
  }
  if (validInternalPreview())
    return (
      <>
        <PageHeading
          title="Index Forecasting"
          eyebrow="EXPERIMENTAL RESEARCH"
          description="The index engine is retained. Hosted market datasets await display approval."
        />
        <Panel>
          <h2>Provider data is restricted for this internal test</h2>
          <p>
            S&amp;P 500 uses the SPY ETF proxy, Nasdaq-100 uses QQQ, and Dow
            Jones uses DIA. ETF share prices are USD, not index points.
          </p>
          <p>
            No approved hosted snapshot is bundled. This page does not present
            saved November observations as current prices. The local index
            calculations and dated saved-data workflow remain available.
          </p>
          <Link href="/strategies/algo">
            Open the synthetic trading simulator →
          </Link>
        </Panel>
      </>
    );
  return (
    <IndexLab embedded savedAvailable={localSavedSourcesAllowed(process.env)} simulation={hostedResearchConfigured()}
      marketAllowed={process.env.TRADEX_RESEARCH_RUNTIME !== "self-hosted" || hostedMarketExecutionAllowed()} />
  );
}
