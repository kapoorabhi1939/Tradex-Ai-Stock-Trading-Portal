import { accountLiveHandler } from "@/lib/agent-preview/account-handler";
export async function POST(request: Request) {
  return accountLiveHandler(request, "discovery");
}
