import { AdminStatus, AdminTable } from "@/components/admin-surfaces";
import { PageHeading, Panel, SectionTitle } from "@/components/ui";
import { getAdminUsers, getAdminMemberships } from "@/lib/admin-live";
import { planName } from "@/lib/membership/entitlements";
import { PLAN_KEYS } from "@/lib/membership/types";
import { setMembershipPlan } from "@/app/actions/admin";

export const metadata = { title: "Admin users" };
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function AdminUsers() {
  const [users, memberships] = await Promise.all([getAdminUsers(), getAdminMemberships()]);
  const expired = new Set(memberships.filter(m => m.expired).map(m=>m.userId));
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / USERS"
        title="User operations."
        description="Review real accounts, product usage and database-backed membership access."
      />
      <Panel className="admin-table-panel">
        <SectionTitle
          title="Accounts"
          sub={`${users.length} registered users`}
        />
        <AdminTable
          label="User accounts"
          headings={["User", "Plan", "Product data", "Joined", "Access"]}
        >
          {users.length === 0 ? (
            <tr>
              <td colSpan={5}>No accounts found.</td>
            </tr>
          ) : (
            users.map((user) => (
              <tr key={user.userId}>
                <td>
                  <strong>{user.displayName || "Unnamed account"}</strong>
                  <small>{user.email}</small>
                </td>
                <td>
                  <span className={`plan-badge plan-${user.plan}`}>
                    {planName(user.plan)}
                  </span>
                </td>
                <td>
                  <small>
                    {user.watchlistItems} watchlist · {user.holdings} holdings ·{" "}
                    {user.alerts} alerts · {user.aiRequests} AI
                  </small>
                </td>
                <td>{date.format(new Date(user.createdAt))}</td>
                <td>
                  <AdminStatus>{expired.has(user.userId) ? "expired" : user.membershipStatus}</AdminStatus>
                  <form action={setMembershipPlan} className="admin-plan-form">
                    <input type="hidden" name="user_id" value={user.userId} />
                    <select
                      key={user.plan}
                      name="plan"
                      defaultValue={user.plan}
                      aria-label={`Plan for ${user.email}`}
                    >
                      {PLAN_KEYS.map((plan) => (
                        <option key={plan} value={plan}>
                          {planName(plan)}
                        </option>
                      ))}
                    </select>
                    {(expired.has(user.userId) || user.membershipStatus !== "active") && (
                      <label><input type="checkbox" required /> Reactivate this account’s plan{expired.has(user.userId) ? " without an end date" : ""}</label>
                    )}
                    <button
                      className="button secondary small-button"
                      type="submit"
                    >
                      Update
                    </button>
                  </form>
                </td>
              </tr>
            ))
          )}
        </AdminTable>
      </Panel>
    </>
  );
}
