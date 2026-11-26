import { SupportWorkspace } from "@/components/support-workspace";
export const metadata = { title: "Help & Support" };
export default async function Support({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string; status?: string }>;
}) {
  const params = await searchParams;
  return <SupportWorkspace selected={params.ticket} filter={params.status} />;
}
