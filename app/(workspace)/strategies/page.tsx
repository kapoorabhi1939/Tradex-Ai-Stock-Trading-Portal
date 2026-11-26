import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/membership/server";
import {
  indexResearchAllowed,
  localSavedSourcesAllowed,
} from "@/lib/research-entitlements";
import PythonLab from "@/components/research-tools/python-lab";

export const metadata = { title: "Python Strategy Lab" };

export default async function Strategies() {
  await requireUser();
  const membership = await getUserPlan();
  return (
    <PythonLab
      key={membership.plan}
      embedded
      savedAvailable={localSavedSourcesAllowed(process.env)}
      etfAllowed={indexResearchAllowed(membership.plan)}
    />
  );
}
