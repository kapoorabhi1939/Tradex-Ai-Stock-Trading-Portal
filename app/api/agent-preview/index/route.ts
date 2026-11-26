import { labRequestAllowed } from "@/lib/agent-preview/admission";
import { liveIdentity } from "@/lib/agent-preview/live-session";
import { liveStatus } from "@/lib/agent-preview/live-policy";
import { labError, labHeaders, readLabBody } from "@/lib/agent-preview/http";
import { record } from "@/lib/agent-preview/contracts";
import { localResearch } from "@/lib/agent-preview/local-research-server";
import { LIVE_STAGES } from "@/lib/agent-preview/live-contracts";
import {
  parseIndexInput,
  type IndexInput,
  type IndexForecast,
} from "@/lib/index-forecast/contracts";
import { buildIndexForecast } from "@/lib/index-forecast/server";
import { reviewIndex } from "@/lib/index-forecast/agents";

export async function POST(request: Request) {
  if (!labRequestAllowed(request, process.env))
    return labError("Preview unavailable.", 404);
  const token = process.env.TRADEX_AGENT_ACCESS_TOKEN;
  if (!token || !liveIdentity(request, token))
    return labError(
      "Unlock Live Research before requesting index research.",
      401,
    );
  let body;
  try {
    body = await readLabBody(request);
    if (!record(body)) throw Error();
  } catch {
    return labError("Invalid request.", 400);
  }
  if (body.action === "baseline") {
    try {
      const input = parseIndexInput(body.input);
      if (input.review) return labError("Use the metered review action.", 400);
      return Response.json(await buildIndexForecast(input), {
        headers: labHeaders,
      });
    } catch {
      return labError("Invalid index settings.", 400);
    }
  }
  if (!liveStatus(process.env).enabled)
    return labError("Live agent review is disabled.", 403);
  return localResearch<
    IndexInput,
    IndexForecast,
    | { type: "index-result"; result: IndexForecast }
    | { type: "research-started"; revision: string },
    IndexForecast
  >({
    request,
    body,
    token,
    lane: "index",
    settings: () => {
      const input = parseIndexInput(body.input);
      if (!input.review)
        throw Error(
          "Choose explicit OpenAI review before starting metered agents.",
        );
      return input;
    },
    dispatchLimit: 10,
    timeout: 100_000,
    result: (snapshot) => snapshot,
    complete: (result) =>
      result.status === "unavailable" ||
      LIVE_STAGES.every((stage) =>
        result.traces.some(
          (trace) => trace.stage === stage && trace.status === "completed",
        ),
      ),
    canResume: (snapshot) =>
      snapshot.status === "available" &&
      LIVE_STAGES.some(
        (stage) =>
          !snapshot.traces.some(
            (trace) => trace.stage === stage && trace.status === "completed",
          ) &&
          snapshot.traces.filter((trace) => trace.stage === stage).length < 2,
      ),
    problem: (result) =>
      result.traces.at(-1)?.error ??
      "The numerical baseline is saved. Agent review is incomplete.",
    async start(job, deps, signal, _emit, save) {
      let report = job.snapshot;
      if (!report) {
        report = await buildIndexForecast(job.settings.input);
        save(report);
      }
      if (report.status !== "available") return report;
      return reviewIndex(report, deps.model, signal, save);
    },
    progress: (revision) => ({ type: "research-started", revision }),
    finish: (result) => ({ type: "index-result", result }),
  });
}
