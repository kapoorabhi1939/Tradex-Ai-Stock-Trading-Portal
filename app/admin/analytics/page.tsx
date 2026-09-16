import {
  AdminMetric,
  AdminStatus,
  AdminTable,
} from "@/components/admin-surfaces";
import { PageHeading, Panel, SectionTitle } from "@/components/ui";
import {
  getAdminAnalytics,
  getAdminOverview,
  getAdminUsers,
} from "@/lib/admin-live";
import { planName } from "@/lib/membership/entitlements";

export const metadata = { title: "Admin analytics" };
const number = new Intl.NumberFormat("en-US");

export default async function AdminAnalytics() {
  const [analytics, overview, users] = await Promise.all([
    getAdminAnalytics(),
    getAdminOverview(),
    getAdminUsers(),
  ]);
  const metrics = [
    [
      "New users — 30 days",
      number.format(analytics.usersLast30Days),
      "Supabase account creation",
    ],
    [
      "Watchlist items",
      number.format(analytics.watchlistItems),
      "Saved across all users",
    ],
    [
      "Portfolio holdings",
      number.format(analytics.portfolioHoldings),
      "Saved positions",
    ],
    [
      "Active alerts",
      number.format(analytics.activeAlerts),
      "Enabled alert rules",
    ],
    [
      "Triggered alerts",
      number.format(analytics.triggeredAlerts),
      "Persisted alert history",
    ],
  ] as const;
  const total = Math.max(overview.totalUsers, 1);
  const mix = [
    ["Free", overview.freeUsers],
    ["Plus", overview.plusUsers],
    ["Pro", overview.proUsers],
    ["Elite", overview.eliteUsers],
  ] as const;
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / ANALYTICS"
        title="Product intelligence."
        description="Live adoption and product-use counts from the Tradex database."
      />
      <div className="admin-metrics">
        {metrics.map(([label, value, detail]) => (
          <AdminMetric
            key={label}
            label={label}
            value={value}
            detail={detail}
          />
        ))}
      </div>
      <div className="admin-analytics-grid">
        <Panel>
          <SectionTitle
            title="Membership mix"
            sub={`${overview.totalUsers} total accounts`}
          />
          <div className="subscription-mix">
            {mix.map(([label, value]) => (
              <div key={label}>
                <div>
                  <strong>{label}</strong>
                  <span>
                    {value} · {Math.round((value / total) * 100)}%
                  </span>
                </div>
                <div className="mix-track">
                  <i style={{ width: `${(value / total) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel className="admin-table-panel">
          <SectionTitle title="Recent signups" sub="Latest real accounts" />
          <AdminTable
            label="Recent signups"
            headings={["User", "Plan", "Status"]}
          >
            {users.length === 0 ? (
              <tr>
                <td colSpan={3}>No accounts found.</td>
              </tr>
            ) : (
              users.slice(0, 5).map((user) => (
                <tr key={user.userId}>
                  <td>
                    <strong>{user.displayName || "Unnamed account"}</strong>
                    <small>{user.email}</small>
                  </td>
                  <td>{planName(user.plan)}</td>
                  <td>
                    <AdminStatus>{user.membershipStatus}</AdminStatus>
                  </td>
                </tr>
              ))
            )}
          </AdminTable>
        </Panel>
      </div>
    </>
  );
}
