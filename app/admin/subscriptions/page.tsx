import {
  AdminMetric,
  AdminStatus,
  AdminTable,
} from "@/components/admin-surfaces";
import { PageHeading, Panel, SectionTitle } from "@/components/ui";
import {
  getAdminMemberships,
  getAdminOverview,
  getAdminTransactions,
} from "@/lib/admin-live";
import { planName } from "@/lib/membership/entitlements";

export const metadata = { title: "Admin subscriptions" };
const number = new Intl.NumberFormat("en-US");
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function AdminSubscriptions() {
  const [summary, memberships, transactions] = await Promise.all([
    getAdminOverview(),
    getAdminMemberships(),
    getAdminTransactions(),
  ]);
  const metrics = [
    ["Free", number.format(summary.freeUsers), "$0 / month"],
    ["Plus", number.format(summary.plusUsers), "$9.99 / month"],
    ["Pro", number.format(summary.proUsers), "$19.99 / month"],
    ["Elite", number.format(summary.eliteUsers), "$39.99 / month"],
    ["Active", number.format(summary.activeMemberships), "Active memberships"],
    [
      "Canceled",
      number.format(summary.canceledMemberships),
      "Canceled memberships",
    ],
    ["Past due", number.format(summary.pastDueMemberships), "Payment status"],
    [
      "Expired periods",
      number.format(summary.expiredMemberships),
      "Period end has passed",
    ],
    [
      "Recognized revenue",
      money.format(summary.recognizedRevenueCents / 100),
      "Successful transactions only",
    ],
  ] as const;
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / SUBSCRIPTIONS"
        title="Membership operations."
        description="Monitor live memberships and recorded billing activity."
      />
      <div className="admin-metrics admin-metrics-four">
        {metrics.map(([label, value, detail]) => (
          <AdminMetric
            key={label}
            label={label}
            value={value}
            detail={detail}
          />
        ))}
      </div>
      <Panel className="admin-table-panel">
        <SectionTitle
          title="Memberships"
          sub={`${memberships.length} account memberships`}
        />
        <AdminTable
          label="Membership records"
          headings={["Account", "Plan", "Status", "Started", "Period end"]}
        >
          {memberships.length === 0 ? (
            <tr>
              <td colSpan={5}>No membership records found.</td>
            </tr>
          ) : (
            memberships.map((item) => (
              <tr key={item.userId}>
                <td>
                  <strong>{item.email}</strong>
                </td>
                <td>{planName(item.plan)}</td>
                <td>
                  <AdminStatus>{item.expired ? "expired" : item.status}</AdminStatus>
                </td>
                <td>{date.format(new Date(item.startedAt))}</td>
                <td>
                  {item.currentPeriodEnd
                    ? date.format(new Date(item.currentPeriodEnd))
                    : "—"}
                </td>
              </tr>
            ))
          )}
        </AdminTable>
      </Panel>
      <Panel className="admin-table-panel">
        <SectionTitle
          title="Transaction history"
          sub={`${transactions.length} recorded events`}
        />
        <AdminTable
          label="Membership transactions"
          headings={["Account", "Plan", "Amount", "Status", "Date"]}
        >
          {transactions.length === 0 ? (
            <tr>
              <td colSpan={5}>No billing transactions yet.</td>
            </tr>
          ) : (
            transactions.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.email}</strong>
                  <small>{item.provider}</small>
                </td>
                <td>{planName(item.plan)}</td>
                <td>{money.format(item.amountCents / 100)}</td>
                <td>
                  <AdminStatus>{item.status}</AdminStatus>
                </td>
                <td>{date.format(new Date(item.createdAt))}</td>
              </tr>
            ))
          )}
        </AdminTable>
      </Panel>
    </>
  );
}
