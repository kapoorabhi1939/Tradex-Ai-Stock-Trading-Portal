import { createHash } from "node:crypto";
import path from "node:path";

export function accountResearchScope(projectUrl: string, userId: string) {
  const project = new URL(projectUrl);
  if (
    project.protocol !== "https:" ||
    !/^[a-z0-9]{20}\.supabase\.co$/.test(project.hostname) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      userId,
    )
  )
    throw Error("Invalid authenticated research scope.");
  return createHash("sha256")
    .update(project.origin + ":" + userId)
    .digest("hex");
}
export function scopedResearchDirectory(root: string, scope?: string) {
  if (scope === undefined) return root;
  if (!/^[a-f0-9]{64}$/.test(scope)) throw Error("Invalid research scope.");
  return path.join(root, "accounts", scope);
}
