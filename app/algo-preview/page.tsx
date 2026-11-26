import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { algoPreviewAllowed } from "@/lib/algo-preview/access";
import AlgoTerminal from "@/components/algo-preview/terminal";
export const metadata = {
  title: "Algo Trading Preview",
  robots: { index: false, follow: false },
};
export default async function AlgoPreview() {
  if (!algoPreviewAllowed(process.env, (await headers()).get("host")))
    notFound();
  return <AlgoTerminal />;
}
