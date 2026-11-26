import { PageHeading, Panel, SectionTitle, EmptyState } from "@/components/ui";
import { DailyCallEditor } from "@/components/daily-call-editor";
import { DailyCallCard } from "@/components/daily-call-card";
import { ActionForm } from "@/components/action-form";
import { manageDailyCall } from "@/app/actions/daily-calls";
import { getDailyCalls } from "@/lib/daily-calls-server";
import { callStatuses, callStatusLabels } from "@/lib/daily-calls";

export const metadata = { title: "Admin Daily Calls" };
export default async function AdminDailyCalls() {
  const { calls, error } = await getDailyCalls(true);
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / DAILY CALLS"
        title="Trading calls."
        description="Write, refine and publish U.S. stock trading calls for your members."
      />
      {error ? (
        <Panel>
          <p className="form-message error" role="alert">
            {error}
          </p>
        </Panel>
      ) : (
        <>
          <Panel>
            <SectionTitle
              title="New Daily Call"
              sub="Starts as an unpublished draft."
            />
            <DailyCallEditor />
          </Panel>
          <SectionTitle
            title="All calls"
            sub={`${calls.length} most recent calls · Drafts stay private`}
          />
          {calls.length === 0 && (
            <EmptyState title="No trading calls yet">
              Create your first call above. Members see only published calls.
            </EmptyState>
          )}
          <div className="calls-grid">
            {calls.map((call) => (
              <div className="stack" key={call.id}>
                <DailyCallCard call={call} />
                <Panel>
                  <p className="eyebrow">
                    {call.published ? "PUBLISHED" : "UNPUBLISHED DRAFT"}
                  </p>
                  <div className="call-actions">
                    <ActionForm
                      action={manageDailyCall}
                      label={call.published ? "Unpublish" : "Publish"}
                      buttonClass="secondary"
                    >
                      <input type="hidden" name="operation" value="publish" />
                      <input type="hidden" name="id" value={call.id} />
                      <input
                        type="hidden"
                        name="published"
                        value={String(!call.published)}
                      />
                    </ActionForm>
                    <ActionForm
                      key={call.status}
                      action={manageDailyCall}
                      label="Update status"
                      buttonClass="secondary"
                    >
                      <input type="hidden" name="operation" value="status" />
                      <input type="hidden" name="id" value={call.id} />
                      <label>
                        Status
                        <select name="status" defaultValue={call.status}>
                          {callStatuses.map((s) => (
                            <option key={s} value={s}>
                              {callStatusLabels[s]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </ActionForm>
                  </div>
                  <details className="call-edit">
                    <summary>Edit call details</summary>
                    <DailyCallEditor call={call} />
                  </details>
                  <ActionForm
                    action={manageDailyCall}
                    label="Delete call"
                    buttonClass="secondary"
                    confirmMessage="Delete this call permanently? Use Closed status if you want to keep its history."
                  >
                    <input type="hidden" name="operation" value="delete" />
                    <input type="hidden" name="id" value={call.id} />
                  </ActionForm>
                </Panel>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
