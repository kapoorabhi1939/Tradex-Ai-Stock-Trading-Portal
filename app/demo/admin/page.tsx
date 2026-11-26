import { redirectDemo } from "@/lib/demo-preview/route";
export default async function LegacyPreview() {
  await redirectDemo("admin", "overview");
}
