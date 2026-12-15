import { validInternalPreview } from "@/lib/internal-testing";
import { requireUser } from "@/lib/auth";
import { accountResearchLocal } from "@/lib/agent-preview/account-access";
import { accountSavedFixture } from "@/lib/agent-preview/account-results";
import AgentWorkspace from "@/components/agent-preview/workspace";
import { hostedResearchConfigured } from "@/lib/hosted-research-policy";
export const metadata = { title: "Market Scanner" };
export default async function Scanner() {
  const { user } = await requireUser();
  const local = await accountResearchLocal();
  return (
    <AgentWorkspace
      scanner
      hosted={validInternalPreview()}
      sharedSamples={!hostedResearchConfigured()}
      local={local}
      initialResult={accountSavedFixture(user.id, local)}
    />
  );
}
