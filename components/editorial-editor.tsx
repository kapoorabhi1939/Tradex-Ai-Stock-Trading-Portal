import { ActionForm } from "./action-form";
import { saveEditorial } from "@/app/actions/editorial";
import type { ContentKind, EditorialEntry } from "@/lib/editorial";
import { Panel } from "./ui";
export function EditorialEditor({
  kind,
  entry,
}: {
  kind: ContentKind;
  entry?: EditorialEntry;
}) {
  return (
    <Panel>
      <h2>
        {entry
          ? "Edit " + entry.title
          : "Create " +
            (kind === "insight"
              ? "insight"
              : kind === "mover"
                ? "mover highlight"
                : "recommendation")}
      </h2>
      <ActionForm
        key={entry ? entry.id + entry.updated_at : "new"}
        action={saveEditorial}
        label="Save content"
        className="support-form"
      >
        <input type="hidden" name="operation" value="save" />
        <input type="hidden" name="kind" value={kind} />
        {entry && <input type="hidden" name="id" value={entry.id} />}
        <label>
          Title
          <input
            name="title"
            defaultValue={entry?.title}
            required
            minLength={3}
            maxLength={160}
          />
        </label>
        <label>
          {kind === "mover"
            ? "Editorial context (prices come from Twelve Data)"
            : "Explanation"}
          <textarea
            name="body"
            defaultValue={entry?.body}
            required
            minLength={10}
            maxLength={8000}
            rows={4}
          />
        </label>
        <div className="integration-fields">
          <label>
            Stock ticker{kind === "insight" ? " (optional)" : ""}
            <input
              name="symbol"
              defaultValue={entry?.symbol}
              maxLength={15}
              required={kind !== "insight"}
            />
          </label>
          <label>
            Category
            <input
              name="category"
              defaultValue={entry?.category ?? "Market context"}
              required
              maxLength={60}
            />
          </label>
          <label>
            Outlook
            <select name="outlook" defaultValue={entry?.outlook ?? "neutral"}>
              {["bullish", "neutral", "bearish"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Risk
            <select name="risk" defaultValue={entry?.risk ?? "Moderate"}>
              {["Low", "Moderate", "High"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Display order
            <input
              type="number"
              name="rank"
              min={0}
              max={99999}
              defaultValue={entry?.rank ?? 0}
            />
          </label>
        </div>
        <label className="checkbox-label">
          <input
            name="published"
            type="checkbox"
            defaultChecked={entry?.published}
          />{" "}
          Published
        </label>
        <label className="checkbox-label">
          <input
            name="premium"
            type="checkbox"
            defaultChecked={entry?.premium}
          />{" "}
          Plus and above only
        </label>
      </ActionForm>
      {entry && (
        <div className="preview-controls">
          <ActionForm
            action={saveEditorial}
            label={entry.published ? "Unpublish" : "Publish"}
          >
            <input type="hidden" name="operation" value="publish" />
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={entry.id} />
            <input
              type="hidden"
              name="published"
              value={String(!entry.published)}
            />
          </ActionForm>
          <ActionForm
            action={saveEditorial}
            label="Delete"
            confirmMessage="Permanently delete this content?"
          >
            <input type="hidden" name="operation" value="delete" />
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="id" value={entry.id} />
          </ActionForm>
        </div>
      )}
    </Panel>
  );
}
