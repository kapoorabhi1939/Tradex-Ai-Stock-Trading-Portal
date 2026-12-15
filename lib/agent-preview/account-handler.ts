import "server-only";
import { validInternalPreview } from "../internal-testing";
import path from "node:path";
import {
  accountLiveAllowed,
  accountResearchAccess,
  privateHeaders,
} from "./account-access";
import { readLabBody, labError } from "./http";
import { record } from "./contracts";
import { researchDirectory } from "./local-research-server";
import { readLocalJson } from "./local-checkpoint";
import { discoveryHandler, studyHandler } from "./live-handlers";
import type { DiscoveryResult } from "./discovery-contracts";
import { hostedResearchConfigured } from "../hosted-research-policy";

export async function accountLiveHandler(
  request: Request,
  lane: "study" | "discovery",
) {
  const access = await accountResearchAccess(request);
  if ("error" in access) return access.error;
  let body;
  try {
    body = await readLabBody(request);
    if (!record(body)) throw Error();
  } catch {
    return labError("Invalid research request.", 400);
  }
  if (validInternalPreview()) {
    if (body.action === "session")
      return Response.json(
        { ready: true, liveAllowed: false },
        { headers: privateHeaders },
      );
    if (body.action === "status")
      return Response.json(
        {
          job: null,
          storage: "unavailable",
          message:
            "Durable research history is not configured for this hosted test.",
        },
        { headers: privateHeaders },
      );
    return labError(
      "Live research and durable saved history are restricted in hosted testing. Use the labeled fixture workflow.",
      403,
    );
  }
  if (body.action === "session")
    return Response.json(
      { ready: true, liveAllowed: await accountLiveAllowed() },
      { headers: privateHeaders },
    );
  if (hostedResearchConfigured() && process.env.TRADEX_MARKET_DISPLAY_APPROVED !== "true" &&
      ["status", "latest"].includes(String(body.action))) {
    if (body.action === "status")
      return Response.json({ job: null }, { headers: privateHeaders });
    return labError("Saved provider observations require market-data display approval.", 403);
  }
  if (body.action === "sample") {
    if (hostedResearchConfigured()) return labError("Shared local historical samples are not exposed on this server. Open your own saved research.", 403);
    if (lane !== "discovery")
      return labError("The shared archive contains multi-stock research.", 404);
    try {
      const result = readLocalJson<DiscoveryResult>(
        path.join(researchDirectory, "latest-discovery.json"),
      );
      return result
        ? Response.json(result, { headers: privateHeaders })
        : labError(
            "No shared historical research sample is saved locally.",
            404,
          );
    } catch {
      return labError("The historical sample could not be opened.", 422);
    }
  }
  if (
    !["status", "latest"].includes(String(body.action)) &&
    !(await accountLiveAllowed())
  )
    return labError(
      "Provider research requires execution approval, market-data approval, secure quota setup and an authorized account. Saved research and fixture simulation remain available.",
      403,
    );
  const handler = lane === "discovery" ? discoveryHandler : studyHandler;
  return handler(
    request,
    body,
    process.env.TRADEX_AGENT_ACCESS_TOKEN ?? "",
    access.scope,
    access.user.id,
  );
}
