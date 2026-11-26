import { accountResearchAccess } from "@/lib/agent-preview/account-access";
import { accountFixtureRun } from "@/lib/agent-preview/fixture-handler";
export async function POST(request: Request) {
  const access = await accountResearchAccess(request);
  if ("error" in access) return access.error;
  return accountFixtureRun(request, access.scope);
}
