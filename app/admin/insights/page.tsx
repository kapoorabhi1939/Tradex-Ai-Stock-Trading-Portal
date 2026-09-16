import { PageHeading, Panel, SectionTitle } from "@/components/ui";
export const metadata = { title: "Admin insights" };
export default function AdminInsights() {
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / INSIGHTS"
        title="Insight publishing."
        description="Editorial publishing is reserved for a future audited workflow."
      />
      <Panel>
        <SectionTitle
          title="No publishing workflow connected"
          sub="No placeholder insights are shown"
        />
        <p className="muted-copy">
          Tradex Insights currently presents the product’s deterministic
          editorial library. Live admin authoring and publication are not
          implemented, so this console does not fabricate drafts, authors or
          publish events.
        </p>
      </Panel>
    </>
  );
}
