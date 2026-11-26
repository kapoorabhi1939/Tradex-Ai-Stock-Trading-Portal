import "server-only";
import { validInternalPreview } from "../internal-testing";
import path from "node:path";
import { accountResearchScope, scopedResearchDirectory } from "./account-scope";
import { researchDirectory } from "./local-research-server";
import { readLocalJson } from "./local-checkpoint";
import type { LabResult } from "./contracts";
export function accountSavedFixture(
  userId: string,
  local: boolean,
): LabResult | null {
  if (!local || validInternalPreview()) return null;
  try {
    const scope = accountResearchScope(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      userId,
    );
    return readLocalJson<LabResult>(
      path.join(
        scopedResearchDirectory(researchDirectory, scope),
        "latest-fixture.json",
      ),
    );
  } catch {
    return null;
  }
}
