import { labRequestAllowed } from "@/lib/agent-preview/admission";
import { record } from "@/lib/agent-preview/contracts";
import { labError, readLabBody } from "@/lib/agent-preview/http";
import { liveStatus } from "@/lib/agent-preview/live-policy";
import { liveIdentity } from "@/lib/agent-preview/live-session";
import { discoveryHandler } from "@/lib/agent-preview/live-handlers";

export async function POST(request: Request) {
  if (!labRequestAllowed(request, process.env))
    return labError("Preview unavailable.", 404);
  if (!liveStatus(process.env).enabled)
    return labError("Live research is disabled in this environment.", 403);
  const token = process.env.TRADEX_AGENT_ACCESS_TOKEN!;
  if (!liveIdentity(request, token))
    return labError("Local lab authorization required.", 401);

  let body;
  try {
    body = await readLabBody(request);
    if (!record(body)) throw Error();
  } catch {
    return labError("Invalid discovery request.", 400);
  }

  return discoveryHandler(request, body, token);
}
