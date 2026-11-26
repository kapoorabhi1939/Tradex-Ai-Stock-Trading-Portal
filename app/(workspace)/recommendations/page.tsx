import { PageHeading } from "@/components/ui";
import {
  EditorialCards,
  SampleEditorial,
  SetupNotice,
} from "@/components/integrated-content";
import { editorialRepository } from "@/lib/editorial-server";
export const metadata = { title: "Recommended Stocks" };
export default async function Recommendations() {
  const repository = await editorialRepository(),
    result = await repository.list("recommendation");
  return (
    <>
      <PageHeading
        eyebrow="RESEARCH SHORTLIST"
        title="Recommended stocks."
        description="Admin-curated research ideas with outlook, risk and rationale. Editorial content is not a guaranteed return or an automated trade."
      />
      {result.error ? (
        <SetupNotice error={result.error} />
      ) : (
        <EditorialCards entries={result.data} />
      )}
      <SampleEditorial kind="recommendation" />
    </>
  );
}
