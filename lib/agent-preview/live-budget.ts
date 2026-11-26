import { mkdir, open } from "node:fs/promises";
import path from "node:path";
import { estimateUsd, MODEL_RATES, type LabModel } from "./budget";

export const LIVE_INPUT_BYTES = 12_000;
export const LIVE_INPUT_TOKENS = 14_000;
export const LIVE_OUTPUT_TOKENS = 750;
export const AGENT_ROUNDS = 4;
export const LIVE_CALLS = 5 * AGENT_ROUNDS;
export const LIVE_CALL_RESERVE = Math.max(
  ...Object.keys(MODEL_RATES).map((name) =>
    estimateUsd(name as LabModel, LIVE_INPUT_TOKENS, LIVE_OUTPUT_TOKENS),
  ),
);

async function takeSlot(root: string, count: number, label: string) {
  await mkdir(root, { recursive: true });
  for (let slot = 0; slot < count; slot++) {
    try {
      const handle = await open(path.join(root, String(slot)), "wx");
      await handle.close();
      return;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  throw Error(label);
}

// Reserve once per dispatched request, across restarts and competing local processes.
// Failed/ambiguous requests keep their slot. A rejected daily reservation may consume
// one experiment slot, conservatively, but can never dispatch an unreserved request.
export function createLiveBudget(
  root: string,
  limits: { run: number; daily: number; experiment: number },
  now = () => new Date(),
  callLimit = LIVE_CALLS,
) {
  let remaining = Math.min(
    callLimit,
    Math.floor(limits.run / LIVE_CALL_RESERVE),
  );
  return async () => {
    if (remaining <= 0) throw Error("Per-run OpenAI budget exhausted.");
    remaining--;
    await takeSlot(
      path.join(root, "experiment"),
      Math.floor(limits.experiment / LIVE_CALL_RESERVE),
      "Local OpenAI experiment budget exhausted.",
    );
    await takeSlot(
      path.join(root, now().toISOString().slice(0, 10)),
      Math.floor(limits.daily / LIVE_CALL_RESERVE),
      "Daily OpenAI budget exhausted.",
    );
  };
}
