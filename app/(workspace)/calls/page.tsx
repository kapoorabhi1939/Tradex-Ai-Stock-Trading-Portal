import { PageHeading, Panel, EmptyState } from "@/components/ui";
import { DailyCallCard } from "@/components/daily-call-card";
import { getDailyCalls } from "@/lib/daily-calls-server";

export const metadata = { title: "Daily Calls" };
export default async function DailyCalls() {
  const { calls, error } = await getDailyCalls();
  return (
    <>
      <PageHeading
        eyebrow="MEMBER RESEARCH / DAILY CALLS"
        title="Daily trading calls."
        description="Admin-published stock ideas with entry levels, targets, stops and execution context."
      />
      <p className="muted">
        These are editorial trading calls, separate from Tradex and AI
        forecasts. Targets and confidence are analyst estimates, not guaranteed
        returns. Statuses are updated by the admin.
      </p>
      {error ? (
        <Panel>
          <p className="form-message error" role="alert">
            {error}
          </p>
        </Panel>
      ) : calls.length ? (
        <div className="calls-grid">
          {calls.map((call) => (
            <DailyCallCard key={call.id} call={call} />
          ))}
        </div>
      ) : (
        <EmptyState title="No published calls yet">
          New trading calls will appear here when the admin publishes them.
        </EmptyState>
      )}
    </>
  );
}
