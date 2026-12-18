import { validInternalPreview } from "@/lib/internal-testing";
import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/membership/server";
import {
  indexResearchAllowed,
  localSavedSourcesAllowed,
} from "@/lib/research-entitlements";
import { LockedFeature } from "@/components/product-surfaces";
import IndexLab from "@/components/research-tools/index-lab";
import { accountResearchLocal } from "@/lib/agent-preview/account-access";
import { hostedResearchConfigured, hostedMarketExecutionAllowed } from "@/lib/hosted-research-policy";

export const metadata = { title: "Index Closing Forecast" };

export default async function IndexResearch() {
  await requireUser();
  if (validInternalPreview() || (process.env.TRADEX_RESEARCH_RUNTIME === "self-hosted" && !(await accountResearchLocal())))
    return <LockedFeature title="Index Forecasting">Compare U.S. benchmarks using ETF closing prices and explore potential ranges.</LockedFeature>;
  const membership = await getUserPlan();
  if (!indexResearchAllowed(membership.plan)) {
    return <LockedFeature title="Index Forecasting" plan="Plus">
      Compare simulated closing ranges for U.S. benchmarks using ETF proxies. Live forecasts are currently unavailable.
    </LockedFeature>;
  }
  return (
    <IndexLab embedded savedAvailable={localSavedSourcesAllowed(process.env)} simulation={hostedResearchConfigured()}
      marketAllowed={process.env.TRADEX_RESEARCH_RUNTIME !== "self-hosted" || hostedMarketExecutionAllowed()} />
  );
}
