import { DemoPreview } from "@/components/demo-preview";
import { demoSection } from "@/lib/demo-preview/navigation";
import { requireLocalPreview } from "@/lib/demo-preview/route";
export const metadata = { title: "Unified Local Demo" };
export default async function UnifiedDemo({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireLocalPreview();
  const params = await searchParams;
  const mode = params.mode === "admin" ? "admin" : "member";
  const section = demoSection(mode, params.section);
  return (
    <DemoPreview
      key={mode + ":" + section}
      mode={mode}
      initialSection={section}
    />
  );
}
