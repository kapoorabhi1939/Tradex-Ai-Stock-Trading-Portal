import { AdminMetric } from "@/components/admin-surfaces";
import { PageHeading, Panel, SectionTitle } from "@/components/ui";
import { getAdminOverview } from "@/lib/admin-live";

export const metadata = { title: "Admin overview" };
const number = new Intl.NumberFormat("en-US");
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default async function AdminOverview() {
  const data = await getAdminOverview();
  const metrics = [
    [
      "Total users",
      number.format(data.totalUsers),
      "Registered Supabase accounts",
    ],
    [
      "New users — 30 days",
      number.format(data.newUsers30Days),
      "Recent account creation",
    ],
    [
      "Active memberships",
      number.format(data.activeMemberships),
      "Current membership records",
    ],
    ["Free", number.format(data.freeUsers), "$0 plan"],
    ["Plus", number.format(data.plusUsers), "$9.99 plan"],
    ["Pro", number.format(data.proUsers), "$19.99 plan"],
    ["Elite", number.format(data.eliteUsers), "$39.99 plan"],
    [
      "Watchlist entries",
      number.format(data.watchlistEntries),
      "Saved symbols",
    ],
    [
      "Portfolio holdings",
      number.format(data.portfolioHoldings),
      "Saved positions",
    ],
    ["Active alerts", number.format(data.activeAlerts), "Enabled rules"],
    [
      "AI forecasts",
      number.format(data.aiForecastsGenerated),
      "Successful external forecasts",
    ],
    [
      "ChatGPT forecasts",
      number.format(data.openAIForecasts),
      "Stored OpenAI results",
    ],
    [
      "Claude forecasts",
      number.format(data.anthropicForecasts),
      "Stored Anthropic results",
    ],
    [
      "Successful transactions",
      number.format(data.successfulTransactions),
      "Recorded payment events",
    ],
    [
      "Recognized revenue",
      currency.format(data.recognizedRevenueCents / 100),
      "Successful transactions only",
    ],
  ] as const;
  return (
    <>
      <PageHeading
        eyebrow="OPERATIONS / OVERVIEW"
        title="Tradex operations."
        description="Live account, membership, transaction and AI usage data from Supabase."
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
      <Panel>
        <SectionTitle
          title="Platform snapshot"
          sub="Current operating posture"
        />
        <div className="readiness-list">
          <div>
            <strong>Primary market</strong>
            <span>United States</span>
          </div>
          <div>
            <strong>Default currency</strong>
            <span>USD</span>
          </div>
          <div>
            <strong>Monthly AI requests</strong>
            <span>{number.format(data.aiRequestsThisMonth)}</span>
          </div>
          <div>
            <strong>Active forecast cache</strong>
            <span>{number.format(data.activeForecastCacheEntries)}</span>
          </div>
          <div>
            <strong>Revenue basis</strong>
            <span>Successful transactions</span>
          </div>
        </div>
      </Panel>
    </>
  );
}
