import { labRequestAllowed } from "@/lib/agent-preview/admission";
import { liveIdentity } from "@/lib/agent-preview/live-session";
import { labError, labHeaders, readLabBody } from "@/lib/agent-preview/http";
import { executeBacktest, strategyCode } from "@/lib/python-lab/server";
import { parsePythonInput } from "@/lib/python-lab/contracts";

export async function POST(request: Request) {
  if (!labRequestAllowed(request, process.env))
    return labError("Preview unavailable.", 404);
  try {
    const input = parsePythonInput(await readLabBody(request));
    const token = process.env.TRADEX_AGENT_ACCESS_TOKEN;
    if (input.source !== "fixture" && (!token || !liveIdentity(request, token)))
      return labError(
        "Unlock Live Research before using provider history.",
        401,
      );
    const result = await executeBacktest(input, request.signal);
    return Response.json(
      { result, code: await strategyCode(input.config.strategy) },
      { headers: labHeaders },
    );
  } catch (error) {
    return labError(
      error instanceof Error && !/ENOENT|EACCES|JSON/.test(error.message)
        ? error.message.slice(0, 220)
        : "The backtest could not complete.",
      422,
    );
  }
}
