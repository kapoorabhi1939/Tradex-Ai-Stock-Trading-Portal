import { SupportWorkspace } from "@/components/support-workspace";
export const metadata = { title: "Support Tickets" };
export default async function Support({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string; status?: string }>;
}) {
  const params = await searchParams;
  return (
    <SupportWorkspace admin selected={params.ticket} filter={params.status} />
  );
}
