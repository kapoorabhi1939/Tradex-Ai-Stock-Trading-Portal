import { requireUser } from "@/lib/auth";
import AlgoTerminal from "@/components/algo-preview/terminal";
import { accountResearchLocal } from "@/lib/agent-preview/account-access";

export const metadata = { title: "Algorithmic Trading Simulator" };

export default async function AlgoTrading() {
  await requireUser();
  return <AlgoTerminal embedded savedHistory={await accountResearchLocal()} />;
}
