import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import path from "node:path";
import { configuredModel } from "./budget";
import { createLiveBudget, LIVE_CALLS, LIVE_CALL_RESERVE } from "./live-budget";
import { createLiveModel } from "./live-model";
import { liveLimits } from "./live-policy";
import { liveAdmission, loadLiveMarket, secGet } from "./live-server";
import { createSecResearch } from "./sec";
import {
  localCheckpoint,
  interruption,
  researchFailure,
  reserveRunCall,
  runView,
  type Checkpoint,
} from "./local-checkpoint";
import { labError, labHeaders } from "./http";
import { researchStream } from "./research-stream";
import { scopedResearchDirectory } from "./account-scope";

export const researchDirectory = path.resolve(".cache", "tradex-agent-lab");
export const modelName = () =>
  configuredModel(
    process.env.TRADEX_AGENT_OPENAI_MODEL ?? process.env.OPENAI_MODEL,
  );
type CoreSettings<Settings> = {
  input: Settings;
  model: ReturnType<typeof modelName>;
  callLimit: number;
  owner: string;
};
type Context<Settings, Snapshot, Event, Result> = {
  request: Request;
  body: Record<string, unknown>;
  token: string;
  scope?: string;
  lane: "study" | "discovery" | "index";
  settings: () => Settings;
  dispatchLimit: number;
  result: (snapshot: Snapshot) => Result | undefined;
  complete: (result: Result) => boolean;
  canResume: (snapshot: Snapshot) => boolean;
  problem: (result: Result) => string;
  start: (
    job: Checkpoint<CoreSettings<Settings>, Snapshot>,
    deps: {
      model: ReturnType<typeof createLiveModel>;
      sec: ReturnType<typeof createSecResearch>;
      market: typeof loadLiveMarket;
    },
    signal: AbortSignal,
    emit: (event: Event) => void,
    save: (snapshot: Snapshot) => void,
  ) => Promise<Result>;
  progress: (revision: string) => Event;
  finish: (result: Result) => Event;
  retain?: (result: Result) => void;
  timeout?: number;
};

const shared = globalThis as typeof globalThis & {
  tradexActiveLocalResearch?: {
    lane: string;
    revision: string;
    stop: AbortController;
  };
};

export async function localResearch<Settings, Snapshot, Event, Result>(
  option: Context<Settings, Snapshot, Event, Result>,
) {
  const { request, body, token, lane } = option;
  const owner = option.scope
    ? "account:" + option.scope
    : createHmac("sha256", token)
        .update("tradex-local-research-owner-v1")
        .digest("hex");
  const store = localCheckpoint<CoreSettings<Settings>, Snapshot>(
    path.join(
      scopedResearchDirectory(researchDirectory, option.scope),
      lane + "-checkpoint.json",
    ),
  );
  const active = () => shared.tradexActiveLocalResearch;
  const load = () => {
    const job = store.load();
    return job?.settings.owner === owner ? job : null;
  };
  if (body.action === "status") {
    try {
      const job = load();
      if (!job) return Response.json({ job: null }, { headers: labHeaders });
      const view = runView(job, active()?.revision === job.revision);
      return Response.json(
        { job: view, result: job.snapshot && option.result(job.snapshot) },
        { headers: labHeaders },
      );
    } catch (error) {
      return labError(researchFailure(error), 422);
    }
  }
  if (body.action === "cancel") {
    const current = active();
    if (
      !current ||
      current.lane !== lane ||
      current.revision !== body.revision ||
      load()?.revision !== current.revision
    )
      return labError("The research run is no longer active.", 409);
    current.stop.abort(Error("User cancelled."));
    return Response.json({ stopping: true }, { headers: labHeaders });
  }

  const resume = body.action === "resume" || body.action === "retry";
  const release = liveAdmission.acquire();
  if (!release) return labError("Another live research run is active.", 429);

  const stop = new AbortController();
  const transport = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    transport.signal,
    stop.signal,
    AbortSignal.timeout(option.timeout ?? 100_000),
  ]);
  let job;
  const ceiling = Math.min(
    option.dispatchLimit,
    Math.floor(liveLimits(process.env).run / LIVE_CALL_RESERVE),
  );
  try {
    const prior = load();
    if (resume && (!prior?.resumable || prior.revision !== body.revision)) {
      release();
      return labError(
        "This checkpoint has changed or cannot be resumed. Reopen the saved run.",
        409,
      );
    }
    if (!resume && body.action !== "start" && body.action !== undefined) {
      release();
      return labError("Unknown research action.", 400);
    }
    if (prior && resume) {
      if (prior.settings.model !== modelName()) {
        release();
        return labError(
          "Restore the original model configuration to resume this run.",
          409,
        );
      }
      if (prior.reserved >= Math.min(ceiling, prior.settings.callLimit)) {
        release();
        return labError("Per-run OpenAI budget exhausted.", 409);
      }
      job = {
        ...prior,
        revision: randomUUID(),
        state: "running" as const,
        reason: undefined,
      };
    } else {
      job = {
        version: 1 as const,
        revision: randomUUID(),
        state: "running" as const,
        resumable: true,
        reserved: 0,
        settings: {
          input: option.settings(),
          model: modelName(),
          owner,
          callLimit: ceiling,
        },
        snapshot: undefined as Snapshot | undefined,
      };
    }
    store.save(job);
    shared.tradexActiveLocalResearch = { lane, revision: job.revision, stop };
  } catch (error) {
    release();
    return labError(
      error instanceof Error &&
        /^(Choose |Invalid |Local research checkpoint)/.test(error.message)
        ? error.message
        : "Live research could not start.",
      422,
    );
  }

  const current: Checkpoint<CoreSettings<Settings>, Snapshot> = job;
  return researchStream(
    request,
    transport,
    async (emit) => {
      try {
        emit(option.progress(current.revision));
        const reserve = createLiveBudget(
          path.join(researchDirectory, "live-v1"),
          liveLimits(process.env),
          undefined,
          option.dispatchLimit,
        );
        const limit = Math.min(ceiling, current.settings.callLimit);
        const model = createLiveModel(
          process.env.OPENAI_API_KEY!,
          current.settings.model,
          () =>
            reserveRunCall(current, limit, () => store.save(current), reserve),
        );
        const result = await option.start(
          current,
          { model, sec: createSecResearch(secGet), market: loadLiveMarket },
          signal,
          emit,
          (snapshot) => {
            current.snapshot = snapshot;
            store.save(current);
          },
        );
        const complete = option.complete(result);
        current.state = complete
          ? "completed"
          : signal.aborted
            ? "interrupted"
            : "partial";
        current.reason = complete
          ? undefined
          : signal.aborted
            ? interruption(signal)
            : option.problem(result);
        current.resumable =
          !complete &&
          current.reserved < limit &&
          (!current.snapshot || option.canResume(current.snapshot));
        store.save(current);
        if (complete) option.retain?.(result);
        return result;
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.startsWith("Local research checkpoint")
        )
          throw error;
        current.state = signal.aborted ? "interrupted" : "failed";
        current.reason = signal.aborted
          ? interruption(signal)
          : researchFailure(error);
        current.resumable =
          current.reserved < Math.min(ceiling, current.settings.callLimit) &&
          (!current.snapshot || option.canResume(current.snapshot));
        store.save(current);
        throw Error(current.reason);
      } finally {
        delete shared.tradexActiveLocalResearch;
        release();
      }
    },
    option.finish,
  );
}

export const manualDispatchLimit = LIVE_CALLS;
export const discoveryDispatchLimit = LIVE_CALLS * 2 + 2;
