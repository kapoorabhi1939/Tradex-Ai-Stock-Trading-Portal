import { AdminShell } from "@/components/admin-shell";
import { requireLiveAdmin } from "@/lib/admin-live";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireLiveAdmin();
  return <AdminShell>{children}</AdminShell>;
}
