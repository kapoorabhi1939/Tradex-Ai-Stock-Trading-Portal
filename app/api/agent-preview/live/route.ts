import { labRequestAllowed } from "@/lib/agent-preview/admission";
import { record } from "@/lib/agent-preview/contracts";
import { labError, labHeaders, readLabBody } from "@/lib/agent-preview/http";
import { checkLabToken, liveStatus } from "@/lib/agent-preview/live-policy";
import { LAB_COOKIE, labSession, liveIdentity, SESSION_SECONDS } from "@/lib/agent-preview/live-session";
import { studyHandler } from "@/lib/agent-preview/live-handlers";

export async function POST(request: Request) {
  if (!labRequestAllowed(request, process.env))
    return labError("Preview unavailable.", 404);
  if (!liveStatus(process.env).enabled)
    return labError("Live research is disabled in this environment.", 403);
  const token = process.env.TRADEX_AGENT_ACCESS_TOKEN!;
  const owner = liveIdentity(request, token);
  let body: Record<string, unknown>;
  try {
    const value = await readLabBody(request);
    if (!record(value)) throw Error();
    body = value;
  } catch {
    return labError("Invalid research request.", 400);
  }

  if (body.action === "unlock") {
    if (
      !request.headers.get("origin") ||
      request.headers.get("sec-fetch-site") !== "same-origin" ||
      typeof body.token !== "string" ||
      !checkLabToken("Bearer " + body.token, token)
    ) {
      return labError("Local lab authorization required.", 401);
    }
    return Response.json(
      { ready: true },
      {
        headers: {
          ...labHeaders,
          "Set-Cookie": `${LAB_COOKIE}=${labSession(token)}; HttpOnly; SameSite=Strict; Path=/api/agent-preview; Max-Age=${SESSION_SECONDS}`,
        },
      },
    );
  }
  if (!owner) return labError("Local lab authorization required.", 401);
  if (body.action === "session")
    return Response.json({ ready: true }, { headers: labHeaders });

  return studyHandler(request, body, token);
}
