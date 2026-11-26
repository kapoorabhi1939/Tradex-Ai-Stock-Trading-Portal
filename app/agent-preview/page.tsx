import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { algoPreviewAllowed } from "@/lib/algo-preview/access";
import { liveStatus } from "@/lib/agent-preview/live-policy";
import { defaultDates } from "@/lib/agent-preview/live-contracts";
import ResearchModes from "@/components/agent-preview/mode";

export const metadata = {
  title: "Stock Research Lab",
  robots: { index: false, follow: false },
};

export default async function AgentPreview() {
  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-host");
  if (
    !algoPreviewAllowed(process.env, incoming.get("host")) ||
    (forwarded && !algoPreviewAllowed(process.env, forwarded))
  )
    notFound();
  return (
    <ResearchModes status={liveStatus(process.env)} dates={defaultDates()} />
  );
}
