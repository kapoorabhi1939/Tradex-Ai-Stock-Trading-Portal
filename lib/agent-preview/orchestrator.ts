import {
  MAX_RUN_MS,
  labInput,
  validDate,
  validateSeries,
  type LabEvent,
  type LabResult,
  type MarketSource,
  type Reasoner,
  type ResearchSource,
  type Stage,
  type StageLog,
  type Series,
  type Scan,
} from "./contracts";
import {
  abortable,
  analyzeResearch,
  analyzeTechnical,
  assessRisk,
  coordinate,
  scanMarket,
} from "./stages";

export type PipelineOptions = {
  scanOnly?: boolean;
  market: MarketSource;
  research: ResearchSource;
  reasoner: Reasoner;
  signal?: AbortSignal;
  onEvent?: (event: LabEvent) => void;
  now?: () => Date;
  timeoutMs?: number;
};

export async function runLab(
  raw: unknown,
  options: PipelineOptions,
): Promise<LabResult> {
  const input = labInput(raw);
  const asOf = (options.now?.() ?? new Date()).toISOString().slice(0, 10);
  if (!validDate(asOf) || input.reasoning !== options.reasoner.name)
    throw Error("Invalid run provenance.");
  const timer = AbortSignal.timeout(
    Math.min(options.timeoutMs ?? MAX_RUN_MS, MAX_RUN_MS),
  );
  const signal = options.signal
    ? AbortSignal.any([options.signal, timer])
    : timer;
  const logs: StageLog[] = [];
  let partial = false;

  function emit(log: StageLog) {
    logs.push(log);
    options.onEvent?.({ type: "stage", log });
  }

  async function stage<T>(
    name: Stage,
    detail: string,
    run: () => Promise<{ output: T; detail: string; sourceIds: string[] }>,
  ) {
    const started = performance.now();
    emit({
      stage: name,
      detail,
      status: "running",
      durationMs: 0,
      sourceIds: [],
    });
    try {
      const outcome = await abortable(run, signal);
      emit({
        stage: name,
        status: "completed",
        detail: outcome.detail,
        durationMs: performance.now() - started,
        sourceIds: [...new Set(outcome.sourceIds)],
      });
      return outcome.output;
    } catch (error) {
      emit({
        stage: name,
        status: "failed",
        detail: signal.aborted
          ? "Analysis canceled or timed out."
          : "Stage failed validation.",
        durationMs: performance.now() - started,
        sourceIds: [],
      });
      throw error;
    }
  }

  const { scan, available } = await stage(
    "scanner",
    "Validating daily bars and applying the selected screen.",
    async () => {
      const available: Series[] = [];
      const excluded: Scan["excluded"] = [];
      const acquisitions = await Promise.allSettled(
        input.symbols.map(async (symbol) => {
          const deadline = AbortSignal.any([
            signal,
            AbortSignal.timeout(8_000),
          ]);
          const series = await abortable(
            () => options.market.history(symbol, deadline),
            deadline,
          );
          if (!series) throw Error("Unavailable: no daily history.");
          const validated = validateSeries(series, symbol, asOf, input.data);
          const age =
            (Date.parse(asOf) - Date.parse(validated.source.date)) / 86_400_000;
          return {
            ...validated,
            stale: validated.stale || (input.data !== "fixture" && age > 7),
          };
        }),
      );
      signal.throwIfAborted();
      acquisitions.forEach((result, index) => {
        if (result.status === "fulfilled") available.push(result.value);
        else {
          excluded.push({
            symbol: input.symbols[index],
            reason:
              "Unavailable: daily history is missing, invalid or timed out.",
          });
          partial = true;
        }
      });
      const scan = scanMarket(available, input, excluded);
      return {
        output: { scan, available },
        detail: `${scan.candidates.length} of ${input.symbols.length} passed the screen.`,
        sourceIds: available.map((s) => s.source.id),
      };
    },
  );
  options.onEvent?.({ type: "scan", scan });

  const finish = (reports: LabResult["reports"]) => {
    const result: LabResult = {
      scan,
      reports,
      logs,
      status: partial ? "partial" : "completed",
      usage: options.reasoner.usage(),
      provenance: {
        input,
        asOf,
        market: input.data,
        research: "Archived company disclosures",
        reasoning: input.reasoning,
      },
    };
    options.onEvent?.({ type: "result", result });
    return result;
  };
  if (options.scanOnly) return finish([]);

  const selected = scan.candidates.map((candidate) => ({
    candidate,
    series: available.find((series) => series.symbol === candidate.symbol)!,
  }));

  async function eachCandidate<T, R>(
    name: Stage,
    detail: string,
    items: T[],
    run: (item: T) => Promise<{ output: R; sourceIds: string[] }>,
  ) {
    return stage(name, detail, async () => {
      const output: R[] = [];
      const sourceIds: string[] = [];
      for (const item of items) {
        signal.throwIfAborted();
        try {
          const result = await run(item);
          output.push(result.output);
          sourceIds.push(...result.sourceIds);
        } catch {
          signal.throwIfAborted();
          partial = true;
        }
      }
      if (items.length && !output.length)
        throw Error("No candidate passed stage validation.");
      return {
        output,
        detail: items.length
          ? `${output.length} of ${items.length} candidates processed.`
          : "No qualifying candidates.",
        sourceIds,
      };
    });
  }

  const technical = await eachCandidate(
    "technical",
    "Measuring trend, momentum and levels.",
    selected,
    async (item) => {
      const technical = await analyzeTechnical(
        item.series,
        options.reasoner,
        signal,
      );
      if (technical.explanation.status === "unavailable") partial = true;
      return {
        output: { ...item, technical },
        sourceIds: [item.series.source.id],
      };
    },
  );
  const researched = await eachCandidate(
    "research",
    "Checking vetted company disclosures against the analysis date.",
    technical,
    async (item) => {
      const {
        output: research,
        sources,
        sourceFailed,
      } = await analyzeResearch(
        item.series,
        options.research,
        options.reasoner,
        signal,
      );
      if (
        sourceFailed ||
        (research.facts.length && research.summary.status === "unavailable")
      )
        partial = true;
      return {
        output: { ...item, research, sources },
        sourceIds: sources.map((s) => s.id),
      };
    },
  );
  const assessed = await eachCandidate(
    "risk",
    "Applying risk rules and reviewing failure scenarios.",
    researched,
    async (item) => {
      const risk = await assessRisk(
        item.series,
        item.candidate,
        item.research,
        options.reasoner,
        signal,
      );
      if (risk.assessment.status === "unavailable") partial = true;
      return { output: { ...item, risk }, sourceIds: [item.series.source.id] };
    },
  );
  const reports = await eachCandidate(
    "coordinator",
    "Reconciling findings and preparing strategy templates.",
    assessed,
    async (item) => {
      const output = coordinate(
        item.candidate,
        item.series,
        item.technical,
        item.research,
        item.risk,
        item.sources,
      );
      return { output, sourceIds: output.sources.map((s) => s.id) };
    },
  );

  return finish(reports);
}
