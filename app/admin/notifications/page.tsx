import { requireLiveAdmin } from "@/lib/admin-live";
import { notificationPolicy } from "@/lib/login-notifications/config";
import { liveEnabled } from "@/lib/login-notifications/core";
import { repositoryError } from "@/lib/editorial";
import { PageHeading, Panel } from "@/components/ui";
import { SetupNotice } from "@/components/integrated-content";
export const metadata = { title: "Login Notifications" };
export default async function Notifications() {
  const { db } = await requireLiveAdmin(),
    policy = notificationPolicy();
  const result = await db.rpc("tradex_login_notification_history");
  const rows = (result.data ?? []) as {
    occurred_at: string;
    email_state: string;
    whatsapp_state: string;
  }[];
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / LOGIN NOTIFICATIONS"
        title="Know when a session begins."
        description="Server-side successful-login detection and delivery status. Refreshes and routine navigation do not send notifications."
      />
      <Panel>
        <h2>
          Delivery{" "}
          {liveEnabled(policy)
            ? "configured"
            : "disabled / pending configuration"}
        </h2>
        <p>
          No delivery is activated by this page. Email and WhatsApp require
          separate provider, recipient and storage approval. API acceptance is
          submitted, not confirmed delivery.
        </p>
      </Panel>
      {result.error ? (
        <SetupNotice error={repositoryError(result.error.code)} />
      ) : (
        <Panel>
          <h2>Recorded login events</h2>
          {rows.length ? (
            rows.map((r, i) => (
              <p key={i}>
                {new Date(r.occurred_at).toLocaleString("en-US")} · Email:{" "}
                {r.email_state} · WhatsApp: {r.whatsapp_state}
              </p>
            ))
          ) : (
            <p>
              No recorded events. No simulated login history is mixed into this
              account.
            </p>
          )}
        </Panel>
      )}
    </>
  );
}
