import { labError, labHeaders } from "./http";
import { researchFailure } from "./local-checkpoint";

type ErrorEvent = { type: "error"; message: string };

export async function researchStream<Event, Result>(
  request: Request,
  controller: AbortController,
  execute: (emit: (event: Event) => void) => Promise<Result>,
  finish: (result: Result) => Event,
) {
  if (request.headers.get("accept") !== "application/x-ndjson") {
    try {
      return Response.json(await execute(() => {}), { headers: labHeaders });
    } catch (error) {
      return labError(researchFailure(error), 422);
    }
  }
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(target) {
        function emit(event: Event | ErrorEvent) {
          if (controller.signal.aborted || request.signal.aborted) return;
          try {
            target.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
          } catch {
            controller.abort();
          }
        }

        try {
          emit(finish(await execute(emit)));
        } catch (error) {
          emit({ type: "error", message: researchFailure(error) });
        } finally {
          if (!controller.signal.aborted) target.close();
        }
      },
      cancel() {
        controller.abort();
      },
    }),
    {
      headers: {
        ...labHeaders,
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "X-Accel-Buffering": "no",
      },
    },
  );
}
