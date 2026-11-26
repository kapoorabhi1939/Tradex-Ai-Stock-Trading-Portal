import { mkdir, open } from "node:fs/promises";
import path from "node:path";

export const MAX_INPUT_BYTES = 6_000;
export const INPUT_RESERVE = 8_000; // UTF-8 bytes bound text tokens, plus 2,000 for request framing.
export const MAX_OUTPUT_TOKENS = 500;
export const MAX_MODEL_CALLS = 9;
export const MAX_EXPERIMENT_USD = 2;
const MAX_EXPERIMENT_RUNS = 30;
export const MODEL_RATES = {
  "gpt-5.6-luna": { input: 0.25, output: 1.2 },
  "gpt-5.4-nano-2026-03-17": { input: 0.25, output: 1.25 },
} as const;
export type LabModel = keyof typeof MODEL_RATES;

export function configuredModel(value: string | undefined): LabModel {
  const model = value?.trim() || "gpt-5.6-luna";
  if (!Object.hasOwn(MODEL_RATES, model)) throw Error("Unknown model pricing.");
  return model as LabModel;
}

export function estimateUsd(
  model: LabModel,
  inputTokens: number,
  outputTokens: number,
) {
  const rates = MODEL_RATES[model];
  return (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;
}

// One immutable slot per experiment run. Charge every slot at the highest possible
// configured model rate so a price/model change cannot free prior reservations.
export const RUN_RESERVE_USD = Math.max(
  ...Object.keys(MODEL_RATES).map(
    (model) =>
      MAX_MODEL_CALLS *
      estimateUsd(model as LabModel, INPUT_RESERVE, MAX_OUTPUT_TOKENS),
  ),
);

export async function reserveExperimentRun(root: string, budget: number) {
  if (!Number.isFinite(budget) || budget <= 0 || budget > MAX_EXPERIMENT_USD)
    throw Error("Experiment budget must be greater than zero and at most $2.");
  const slots = Math.min(
    MAX_EXPERIMENT_RUNS,
    Math.floor(budget / RUN_RESERVE_USD),
  );
  await mkdir(root, { recursive: true });
  for (let slot = 0; slot < slots; slot++) {
    try {
      const file = await open(path.join(root, `run-${slot + 1}`), "wx");
      await file.close();
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  throw Error("Local OpenAI experiment limit reached.");
}
