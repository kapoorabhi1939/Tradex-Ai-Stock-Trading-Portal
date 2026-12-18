import { getAlertWorkspace } from "@/lib/workspace";
import { PageHeading } from "@/components/ui";
import { AlertsManager } from "@/components/alerts-manager";
import { getUserPlan } from "@/lib/membership/server";
import { getAlertLimit } from "@/lib/membership/entitlements";
export const metadata = { title: "Alerts center" };
export default async function Alerts() {
  const [data, membership] = await Promise.all([
    getAlertWorkspace(),
    getUserPlan(),
  ]);
  const limit = getAlertLimit(membership.plan);
  return (
    <>
      <PageHeading
        eyebrow="ALERTS / CONDITIONS THAT MATTER"
        title="Stay close to your thesis."
        description={`Track price and technical conditions across your saved instruments. ${data.rules.length} of ${limit} alert rules used.`}
      />
      <AlertsManager limit={limit} rules={data.rules} activity={data.activity} />
    </>
  );
}
