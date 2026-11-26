import { requireUser } from "@/lib/auth";
import { Shell } from "@/components/shell";
import { getAccount } from "@/lib/workspace";
import { isCurrentAdmin } from "@/lib/admin";
import { getUserPlan } from "@/lib/membership/server";
import { planName } from "@/lib/membership/entitlements";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, membership] = await Promise.all([getAccount(), getUserPlan()]);
  const { user } = await requireUser();
  return (
    <Shell
      accountId={user.id}
      email={data.email}
      displayName={data.displayName}
      admin={await isCurrentAdmin()}
      plan={planName(membership.plan)}
    >
      {children}
    </Shell>
  );
}
