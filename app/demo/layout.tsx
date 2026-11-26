import { requireLocalPreview } from "@/lib/demo-preview/route";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function DemoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireLocalPreview();
  return children;
}
