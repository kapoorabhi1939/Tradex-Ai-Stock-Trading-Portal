import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { algoPreviewAllowed } from "@/lib/algo-preview/access";
import PythonLab from "@/components/research-tools/python-lab";
export const metadata = {
  title: "Python Strategy Lab",
  robots: { index: false, follow: false },
};
export default async function PythonPreview() {
  const incoming = await headers();
  const forwarded = incoming.get("x-forwarded-host");
  if (
    !algoPreviewAllowed(process.env, incoming.get("host")) ||
    (forwarded && !algoPreviewAllowed(process.env, forwarded))
  )
    notFound();
  return <PythonLab preview />;
}
