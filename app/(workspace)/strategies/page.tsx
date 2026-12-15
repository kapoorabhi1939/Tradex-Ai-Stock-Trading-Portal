import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/membership/server";
import {
  indexResearchAllowed,
  localSavedSourcesAllowed,
} from "@/lib/research-entitlements";
import PythonLab from "@/components/research-tools/python-lab";
import { accountResearchLocal } from "@/lib/agent-preview/account-access";
import { hostedMarketExecutionAllowed } from "@/lib/hosted-research-policy";
import { Panel } from "@/components/ui";

export const metadata = { title: "Python Strategy Lab" };

export default async function Strategies() {
  await requireUser();
  if (process.env.TRADEX_RESEARCH_RUNTIME === "self-hosted" && !(await accountResearchLocal()))
    return <Panel><h1>Python Strategy Lab</h1><p>Restricted to authorized internal testers. Your other account features remain available.</p></Panel>;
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
