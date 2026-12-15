import { validInternalPreview } from "@/lib/internal-testing";
import { requireUser } from "@/lib/auth";
import { accountResearchLocal } from "@/lib/agent-preview/account-access";
import { accountSavedFixture } from "@/lib/agent-preview/account-results";
import AgentWorkspace from "@/components/agent-preview/workspace";
import { hostedResearchConfigured } from "@/lib/hosted-research-policy";
export const metadata = { title: "AI Research Agents" };
export default async function AgentResearch() {
  const { user } = await requireUser();
  const local = await accountResearchLocal();
  return (
    <AgentWorkspace
      hosted={validInternalPreview()}
      sharedSamples={!hostedResearchConfigured()}
      local={local}
      initialResult={accountSavedFixture(user.id, local)}
    />
  );
}
