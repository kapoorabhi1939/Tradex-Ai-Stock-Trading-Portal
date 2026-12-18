import { getUserPlan } from "@/lib/membership/server";
import { LockedFeature } from "@/components/product-surfaces";
import { PageHeading } from "@/components/ui";
import {
  EditorialCards,
  SetupNotice,
} from "@/components/integrated-content";
import { editorialRepository } from "@/lib/editorial-server";
export const metadata = { title: "Recommended Stocks" };
export default async function Recommendations() {
  const membership = await getUserPlan();
  const repository = await editorialRepository(),
    result = await repository.list("recommendation");
  return (
    <>
      <PageHeading
        eyebrow="RESEARCH SHORTLIST"
        title="Recommended stocks."
        description="Analyst-curated research ideas with outlook, risk and rationale. Editorial content is not a guaranteed return or an automated trade."
      />
      {result.error ? (
        <SetupNotice error="We couldn’t load these articles. Please try again shortly." />
      ) : (
        <EditorialCards entries={result.data} />
      )}
      {!result.error && membership.plan === "free" && (
        <LockedFeature title="Premium stock ideas" plan="Plus">Compare selected companies, the reasoning behind each idea and its key risks.</LockedFeature>
      )}
    </>
  );
}
