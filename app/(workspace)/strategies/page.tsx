import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/membership/server";
import {
  indexResearchAllowed,
  localSavedSourcesAllowed,
} from "@/lib/research-entitlements";
import PythonLab from "@/components/research-tools/python-lab";
import { accountResearchLocal } from "@/lib/agent-preview/account-access";
import { hostedMarketExecutionAllowed } from "@/lib/hosted-research-policy";
import { LockedFeature } from "@/components/product-surfaces";

export const metadata = { title: "Python Strategy Lab" };

export default async function Strategies() {
  await requireUser();
  if (process.env.TRADEX_RESEARCH_RUNTIME === "self-hosted" && !(await accountResearchLocal()))
    return <LockedFeature title="Python Strategy Lab">Test strategy rules against simulated prices and compare returns, drawdowns and individual trades.</LockedFeature>;
  const membership = await getUserPlan();
  return (
    <PythonLab
      key={membership.plan}
      embedded
      savedAvailable={localSavedSourcesAllowed(process.env)}
      etfAllowed={indexResearchAllowed(membership.plan)}
      marketAllowed={process.env.TRADEX_RESEARCH_RUNTIME !== "self-hosted" || hostedMarketExecutionAllowed()}
    />
  );
}
