import { editorialRepository } from "@/lib/editorial-server";
import type { ContentKind } from "@/lib/editorial";
import { PageHeading, Panel } from "./ui";
import { SetupNotice, SampleEditorial } from "./integrated-content";
import { EditorialEditor } from "./editorial-editor";
export async function AdminEditorial({
  kind,
  title,
}: {
  kind: ContentKind;
  title: string;
}) {
  const repository = await editorialRepository(true),
    result = await repository.list(kind);
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / EDITORIAL"
        title={title}
        description="Manage real published content. Drafts and premium content are filtered by server authorization and database policies."
      />
      {kind === "mover" && (
        <Panel>
          <p>
            Curate ticker highlights and context here. Member mover prices and
            changes are loaded from Twelve Data; this editor does not
            manufacture market prices.
          </p>
        </Panel>
      )}
      {result.error ? (
        <>
          <SetupNotice error={result.error} />
          <SampleEditorial kind={kind} />
        </>
      ) : (
        <>
          <EditorialEditor kind={kind} />
          {result.data.map((entry) => (
            <details className="content-editor" key={entry.id}>
              <summary>
                {entry.title} · {entry.published ? "Published" : "Draft"}
                {entry.premium ? " · Plus+" : ""}
              </summary>
              <EditorialEditor kind={kind} entry={entry} />
            </details>
          ))}
        </>
      )}
    </>
  );
}
