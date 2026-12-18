import { getUserPlan } from "@/lib/membership/server";
import { LockedFeature } from "@/components/product-surfaces";
import { PageHeading } from "@/components/ui";
import {
  EditorialCards,
  SetupNotice,
} from "@/components/integrated-content";
import { editorialRepository } from "@/lib/editorial-server";
export const metadata = { title: "Market Insights" };
export default async function Insights() {
  const membership = await getUserPlan();
  const repository = await editorialRepository(),
    result = await repository.list("insight");
  return (
    <>
      <PageHeading
        eyebrow="TRADEX INSIGHTS"
        title="Market context, thoughtfully curated."
        description="Published editorial observations, separate from quantitative and external AI forecasts."
      />
      {result.error ? (
        <SetupNotice error="We couldn’t load these articles. Please try again shortly." />
      ) : (
        <EditorialCards entries={result.data} />
      )}
      {!result.error && membership.plan === "free" && (
        <LockedFeature title="Premium market insights" plan="Plus">Explore the market themes behind price moves and see which risks our analysts are watching.</LockedFeature>
      )}
    </>
  );
}
