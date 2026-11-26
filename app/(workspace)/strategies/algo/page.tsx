import { requireUser } from "@/lib/auth";
import AlgoTerminal from "@/components/algo-preview/terminal";

export const metadata = { title: "Algorithmic Trading Simulator" };

export default async function AlgoTrading() {
  await requireUser();
  return <AlgoTerminal embedded />;
}
