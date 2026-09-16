import { Shell } from "@/components/shell";
import { getAccount } from "@/lib/workspace";
import { isAdminEmail } from "@/lib/admin";
import { getUserPlan } from "@/lib/membership/server";
import { planName } from "@/lib/membership/entitlements";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, membership] = await Promise.all([getAccount(), getUserPlan()]);
  return (
    <Shell
      email={data.email}
      displayName={data.displayName}
      admin={isAdminEmail(data.email)}
      plan={planName(membership.plan)}
    >
      {children}
    </Shell>
  );
}
