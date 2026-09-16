import { AdminMetric, AdminStatus } from "@/components/admin-surfaces";
import { PageHeading, Panel, SectionTitle } from "@/components/ui";
import { getAdminAIStatus } from "@/lib/admin-live";

export const metadata = { title: "Admin AI providers" };
const number = new Intl.NumberFormat("en-US");
export default async function AdminAIProviders() {
  const data = await getAdminAIStatus();
  const metrics = [
    [
      "Requests this month",
      number.format(data.requestsThisMonth),
      "Successful external forecasts",
    ],
    [
      "ChatGPT requests",
      number.format(data.openAIRequestsThisMonth),
      "Current period",
    ],
    [
      "Claude requests",
      number.format(data.anthropicRequestsThisMonth),
      "Current period",
    ],
    [
      "Users with usage",
      number.format(data.usersWithUsageThisMonth),
      "Current period",
    ],
    [
      "Cached forecasts",
      number.format(data.cachedForecasts),
      "All stored entries",
    ],
    [
      "Active cache entries",
      number.format(data.activeCachedForecasts),
      "Currently unexpired",
    ],
  ] as const;
  return (
    <>
      <PageHeading
        eyebrow="ADMIN / AI PROVIDERS"
        title="Forecast operations."
        description="Configuration status and real provider usage. Secret values are never displayed."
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
          title="Provider status"
          sub="Server-side configuration only"
        />
        <div className="readiness-list">
          <div>
            <strong>Tradex Engine</strong>
            <AdminStatus>Active</AdminStatus>
          </div>
          <div>
            <strong>ChatGPT · {data.openAIModel}</strong>
            <AdminStatus>
              {data.openAIConfigured ? "Connected" : "API key required"}
            </AdminStatus>
          </div>
          <div>
            <strong>Claude · {data.anthropicModel}</strong>
            <AdminStatus>
              {data.anthropicConfigured ? "Connected" : "API key required"}
            </AdminStatus>
          </div>
          <div>
            <strong>ChatGPT cache entries</strong>
            <span>{number.format(data.openAICacheEntries)}</span>
          </div>
          <div>
            <strong>Claude cache entries</strong>
            <span>{number.format(data.anthropicCacheEntries)}</span>
          </div>
        </div>
      </Panel>
    </>
  );
}
