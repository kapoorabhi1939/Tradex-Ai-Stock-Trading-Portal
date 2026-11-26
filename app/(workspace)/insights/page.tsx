import { PageHeading, Panel } from "@/components/ui";
import {
  EditorialCards,
  SampleEditorial,
  SetupNotice,
} from "@/components/integrated-content";
import { editorialRepository } from "@/lib/editorial-server";
export const metadata = { title: "Market Insights" };
export default async function Insights() {
  const repository = await editorialRepository(),
    result = await repository.list("insight");
  return (
    <>
      <PageHeading
        eyebrow="TRADEX INSIGHTS"
        title="Market context, thoughtfully curated."
        description="Published editorial observations, separate from quantitative and external AI forecasts."
      />
      <Panel>
        <p>
          Premium publications require an active Plus, Pro or Elite membership.
          Your account entitlement is enforced by database policy; sample
          preview switching cannot unlock it.
        </p>
      </Panel>
      {result.error ? (
        <SetupNotice error={result.error} />
      ) : (
        <EditorialCards entries={result.data} />
      )}
      <SampleEditorial kind="insight" />
    </>
  );
}
