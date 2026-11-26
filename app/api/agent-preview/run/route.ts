import { labRequestAllowed, singleRun } from "@/lib/agent-preview/admission";
import {
  labInput,
  record,
  MAX_RUN_MS,
  type LabEvent,
  type LabInput,
} from "@/lib/agent-preview/contracts";
import { archivedResearch, fixtureMarket } from "@/lib/agent-preview/fixtures";
import { runLab } from "@/lib/agent-preview/orchestrator";
import { mockReasoner } from "@/lib/agent-preview/providers";
import {
  labError as fail,
  labHeaders as headers,
  readLabBody,
} from "@/lib/agent-preview/http";

const state = globalThis as typeof globalThis & {
  tradexAgentAdmission?: ReturnType<typeof singleRun>;
};
const admission = (state.tradexAgentAdmission ??= singleRun());
export async function POST(request: Request) {
  if (!labRequestAllowed(request, process.env))
    return fail("Preview unavailable.", 404);
  let input: LabInput;
  let scanOnly: boolean;
  try {
    const raw = await readLabBody(request);
    if (!record(raw) || (raw.action !== "scan" && raw.action !== "analyze"))
      throw Error("Unknown action.");
    scanOnly = raw.action === "scan";
    input = labInput(raw.input);
    if (scanOnly) input.reasoning = "mock";
  } catch {
    return fail("Invalid analysis settings.", 400);
  }
  const streaming = request.headers.get("accept") === "application/x-ndjson";
  if (input.reasoning !== "mock" || input.data !== "fixture") {
    return fail(
      "Choose the authorized Live Research endpoint for external providers.",
      403,
    );
  }
  const release = admission.acquire();
  if (!release)
    return fail(
      "Another analysis is running. Try again when it finishes.",
      429,
    );
  const controller = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    controller.signal,
    AbortSignal.timeout(MAX_RUN_MS),
  ]);
  const execute = async (onEvent?: (event: LabEvent) => void) => {
    try {
      return await runLab(input, {
        scanOnly,
        signal,
        onEvent,
        market: fixtureMarket,
        research: archivedResearch,
        reasoner: mockReasoner,
      });
    } finally {
      release();
    }
  };
  if (!streaming) {
    try {
      return Response.json(await execute(), { headers });
    } catch {
      return fail("The fixture pipeline could not complete.", 422);
    }
  }
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(streamController) {
      const emit = (event: LabEvent) => {
        if (!controller.signal.aborted && !request.signal.aborted)
          streamController.enqueue(
            encoder.encode(JSON.stringify(event) + "\n"),
          );
      };
      try {
        await execute(emit);
      } catch {
        emit({
          type: "error",
          message: signal.aborted
            ? "Analysis timed out or was canceled."
            : "Analysis stopped. Check the stage log or local provider configuration and experiment limits.",
        });
      } finally {
        if (!controller.signal.aborted) streamController.close();
      }
    },
    cancel() {
      controller.abort();
    },
  });
  return new Response(stream, {
    headers: {
      ...headers,
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
