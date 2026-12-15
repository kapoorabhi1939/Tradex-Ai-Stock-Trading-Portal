import "server-only";
import path from "node:path";
import { labError, labHeaders } from "./http";
import {
  parseLiveInput,
  type LiveEvent,
  type LiveInput,
  type LiveReport,
} from "./live-contracts";
import { createLiveStudy } from "./live-pipeline";
import { readLocalJson, writeLocalJson } from "./local-checkpoint";
import {
  discoveryDispatchLimit,
  localResearch,
  manualDispatchLimit,
  researchDirectory,
} from "./local-research-server";
import type { LiveSeries } from "./live-market";
import { scopedResearchDirectory } from "./account-scope";
import { discoveryUniverse, type LiveSymbol } from "./universe";
import { discover, type DiscoverySnapshot } from "./discovery";
import { LIVE_CALLS } from "./live-budget";
import type { DiscoveryEvent, DiscoveryResult } from "./discovery-contracts";

type Snapshot = { series?: LiveSeries; result?: LiveReport };
type Settings = {
  input: LiveInput;
  universe: LiveSymbol[];
  creditLimit: number;
};
const currentCreditLimit = () =>
  Math.min(
    Number(process.env.TRADEX_AGENT_MARKET_CREDITS_PER_MINUTE || 1),
    Number(process.env.TRADEX_AGENT_MARKET_CREDITS_PER_DAY || 15),
  );

export async function studyHandler(
  request: Request,
  body: Record<string, unknown>,
  token: string,
  scope?: string,
  userId?: string,
) {
  const latest = path.join(
    scopedResearchDirectory(researchDirectory, scope),
    "latest-study.json",
  );
  if (body.action === "latest") {
    try {
      const saved = readLocalJson<LiveReport>(latest);
      return saved
        ? Response.json(saved, { headers: labHeaders })
        : labError("No saved single-stock study.", 404);
    } catch {
      return labError("Saved study could not be read.", 422);
    }
  }

  return localResearch<LiveInput, Snapshot, LiveEvent, LiveReport>({
    request,
    body,
    token,
    scope,
    userId,
    lane: "study",
    settings: () => parseLiveInput(body.input),
    dispatchLimit: manualDispatchLimit,
    result: (snapshot) => snapshot.result,
    complete: (result) => result.status !== "partial",
    canResume: ({ result }) =>
      !result ||
      (!!result.retryStage &&
        result.traces.filter((trace) => trace.stage === result.retryStage)
          .length < 2),
    problem: (result) =>
      result.traces.at(-1)?.error ??
      "Company research lacks enough validated financial or filing evidence.",
    start: (job, deps, signal, emit, save) => {
      let series = job.snapshot?.series;
      const prior = job.snapshot?.result;
      if (prior && prior.status !== "partial") return Promise.resolve(prior);
      const study = createLiveStudy(
        job.settings.input,
        {
          ...deps,
          savedSeries: series,
          onMarket(value) {
            series = value;
            save({ series, result: prior });
          },
          onCheckpoint: (result) => save({ series, result }),
        },
        prior,
      );
      return study.execute(
        signal,
        (event) => {
          if (event.type !== "live-result") emit(event);
        },
        prior?.retryStage,
      );
    },
    progress: (revision) => ({ type: "research-started", revision }),
    finish: (result) => ({ type: "live-result", result }),
    retain: (result) => writeLocalJson(latest, result),
  });
}

export async function discoveryHandler(
  request: Request,
  body: Record<string, unknown>,
  token: string,
  scope?: string,
  userId?: string,
) {
  const latest = path.join(
    scopedResearchDirectory(researchDirectory, scope),
    "latest-discovery.json",
  );
  if (body.action === "latest") {
    try {
      const saved = readLocalJson<DiscoveryResult>(latest);
      return saved
        ? Response.json(saved, { headers: labHeaders })
        : labError("No saved discovery run.", 404);
    } catch {
      return labError("Saved discovery could not be read.", 422);
    }
  }

  return localResearch<
    Settings,
    DiscoverySnapshot,
    DiscoveryEvent,
    DiscoveryResult
  >({
    request,
    body,
    token,
    scope,
    userId,
    lane: "discovery",
    settings() {
      const universe = discoveryUniverse(
        process.env.TRADEX_AGENT_DISCOVERY_UNIVERSE,
      );
      return {
        universe,
        input: parseLiveInput({ ...body, symbol: universe[0] }),
        creditLimit: currentCreditLimit(),
      };
    },
    dispatchLimit: discoveryDispatchLimit,
    timeout: 210_000,
    result: (snapshot) => snapshot.result,
    complete: (result) => result.status !== "partial",
    canResume: ({ screened, result }) =>
      !screened ||
      result.reports.some(
        (report) =>
          report.retryStage &&
          report.traces.filter((trace) => trace.stage === report.retryStage)
            .length < 3,
      ) ||
      result.reports.length < (result.expectedResearch ?? 0) ||
      (result.reports.length === 2 &&
        result.reports.every((report) => report.status === "complete") &&
        !result.comparison &&
        (result.comparisonTrace?.attempt ?? 0) < 2),
    problem(result) {
      const failures = result.reports.flatMap((report) =>
        report.traces.slice(-1),
      );
      return (
        result.comparisonTrace?.error ??
        failures.find((trace) => trace.error)?.error ??
        (result.screening === "provider-cap"
          ? "Twelve Data reached its credit or rate limit."
          : result.screening === "provider-failure"
            ? "Daily history could not be verified for every screened stock."
            : result.reports.length
              ? "Validated reports are saved. Some evidence is still missing."
              : "No agent report was completed within this run’s limits.")
      );
    },
    start: (job, deps, signal, emit, save) =>
      discover(
        job.settings.input.input,
        {
          ...job.settings.input,
          ...deps,
          creditLimit: Math.min(
            job.settings.input.creditLimit,
            currentCreditLimit(),
          ),
          researchLimit:
            job.settings.callLimit >= discoveryDispatchLimit
              ? 2
              : job.settings.callLimit >= LIVE_CALLS
                ? 1
                : 0,
          onCheckpoint: save,
        },
        signal,
        emit,
        job.snapshot,
      ),
    progress: (revision) => ({ type: "research-started", revision }),
    finish: (result) => ({ type: "discovery-result", result }),
    retain: (result) => {
      if (result.status === "complete") writeLocalJson(latest, result);
    },
  });
}
