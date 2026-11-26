import "server-only";
import { isolatedDemoDeployment } from "@/lib/deployment-mode";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { previewAllowed } from "./model";
import { demoHref, type DemoMode, type DemoSection } from "./navigation";
export async function requireLocalPreview() {
  if (
    !isolatedDemoDeployment() &&
    !previewAllowed(process.env.NODE_ENV, (await headers()).get("host"))
  )
    notFound();
}
export async function redirectDemo(
  mode: DemoMode,
  section: DemoSection = "overview",
) {
  await requireLocalPreview();
  redirect(demoHref(mode, section));
}
