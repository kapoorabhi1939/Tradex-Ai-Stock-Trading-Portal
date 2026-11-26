import "server-only";
import { validInternalPreview } from "../internal-testing";
import { headers } from "next/headers";
import { researchUser, privateHeaders, privatePost } from "../research-access";
import { algoPreviewAllowed } from "../algo-preview/access";
import { hasAdminRole } from "../admin";
import { createClient } from "../supabase/server";
import { accountResearchScope } from "./account-scope";
import { liveStatus } from "./live-policy";
export { privateHeaders };

export async function accountResearchAccess(request: Request) {
  if (!privatePost(request))
    return {
      error: Response.json(
        { message: "Request origin rejected." },
        { status: 403, headers: privateHeaders },
      ),
    } as const;
  const user = await researchUser();
  if (!user)
    return {
      error: Response.json(
        { message: "Sign in to use research tools." },
        { status: 401, headers: privateHeaders },
      ),
    } as const;
  if (
    !validInternalPreview() &&
    (!algoPreviewAllowed(process.env, request.headers.get("host")) ||
      (request.headers.get("x-forwarded-host") &&
        !algoPreviewAllowed(
          process.env,
          request.headers.get("x-forwarded-host"),
        )))
  )
    return {
      error: Response.json(
        {
          message:
            "Account research execution is available only in the approved local application.",
        },
        { status: 403, headers: privateHeaders },
      ),
    } as const;
  const scope = accountResearchScope(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    user.id,
  );
  return { user, scope } as const;
}
export async function accountLiveAllowed() {
  return (
    process.env.TRADEX_ACCOUNT_AGENT_LIVE_ENABLED === "true" &&
    liveStatus(process.env).enabled &&
    (await hasAdminRole(await createClient()))
  );
}
export async function accountResearchLocal() {
  if (validInternalPreview()) return true;
  const incoming = await headers();
  return (
    algoPreviewAllowed(process.env, incoming.get("host")) &&
    (!incoming.get("x-forwarded-host") ||
      algoPreviewAllowed(process.env, incoming.get("x-forwarded-host")))
  );
}
