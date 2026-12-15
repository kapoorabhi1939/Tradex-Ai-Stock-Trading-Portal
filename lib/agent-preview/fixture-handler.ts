import { validInternalPreview } from "../internal-testing";
import { singleRun } from "./admission";
import { labInput, record, MAX_RUN_MS, type LabEvent } from "./contracts";
import { archivedResearch, fixtureMarket } from "./fixtures";
import { runLab } from "./orchestrator";
import { mockReasoner } from "./providers";
import { labError, readLabBody } from "./http";
import { researchStream } from "./research-stream";
import { writeLocalJson } from "./local-checkpoint";
import { scopedResearchDirectory } from "./account-scope";
import { researchDirectory } from "./local-research-server";
import path from "node:path";
import { saveResearchHistory } from "../research-storage";
import { acquireResearchCompute } from "../research-compute";

const state = globalThis as typeof globalThis & {
  tradexAccountFixtureAdmission?: ReturnType<typeof singleRun>;
};
const admission = (state.tradexAccountFixtureAdmission ??= singleRun());

export async function accountFixtureRun(request: Request, scope: string) {
  let input;
  let scanOnly;
  try {
    const body = await readLabBody(request);
    if (!record(body) || !["scan", "analyze"].includes(String(body.action)))
      throw Error();
    input = labInput(body.input);
    scanOnly = body.action === "scan";
    if (input.data !== "fixture" || input.reasoning !== "mock")
      return labError(
        "This action supports the explicitly labeled simulation only.",
        403,
      );
  } catch {
    return labError("Invalid simulation settings.", 400);
  }
  const release = admission.acquire();
  if (!release)
    return labError("Another analysis is active. Retry when it finishes.", 429);
  let compute;
  try {
    compute = acquireResearchCompute();
  } catch {
    release();
    return labError("Research storage is unavailable. Contact the server administrator.", 503);
  }
  if (!compute) { release(); return labError("Another research or Python calculation is active.", 429); }
  const controller = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    controller.signal,
    AbortSignal.timeout(MAX_RUN_MS),
  ]);
  return researchStream<LabEvent, Awaited<ReturnType<typeof runLab>>>(
    request,
    controller,
    async (emit) => {
      try {
        const result = await runLab(input, {
          scanOnly,
          signal,
          market: fixtureMarket,
          research: archivedResearch,
          reasoner: mockReasoner,
          onEvent: (event) => {
            if (event.type !== "result") emit(event);
          },
        });
        signal.throwIfAborted();
        if (!validInternalPreview())
        {
          writeLocalJson(
            path.join(
              scopedResearchDirectory(researchDirectory, scope),
              "latest-fixture.json",
            ),
            result,
          );
          saveResearchHistory(scope, "fixture", scanOnly ? "Simulated market scan" : "Simulated five-agent research", true, result);
        }
        return result;
      } finally {
        try { compute(); } finally { release(); }
      }
    },
    (result) => ({ type: "result", result }),
  );
}
