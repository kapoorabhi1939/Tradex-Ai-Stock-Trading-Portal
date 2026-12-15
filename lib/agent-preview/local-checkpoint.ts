import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

export type RunState =
  "running" | "completed" | "partial" | "interrupted" | "failed";

export type RunView = {
  revision: string;
  state: RunState;
  reason?: string;
  resumable: boolean;
};

export type Checkpoint<Settings, Snapshot> = RunView & {
  version: 1;
  settings: Settings;
  snapshot?: Snapshot;
  reserved: number;
};

export function readLocalJson<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw Error("Local research checkpoint could not be read.");
  }
}

function replaceCheckpoint(temporary: string, destination: string) {
  // Windows file scanners can briefly hold the old or the new file open.
  const wait = new Int32Array(new SharedArrayBuffer(4));
  for (let attempt = 0; ; attempt++) {
    try {
      renameSync(temporary, destination);
      return;
    } catch (error) {
      if (process.platform !== "win32" || attempt === 5 ||
        !["EPERM", "EBUSY", "EACCES"].includes((error as NodeJS.ErrnoException).code ?? ""))
        throw error;
      Atomics.wait(wait, 0, 0, 10 * (attempt + 1));
    }
  }
}

export function writeLocalJson(file: string, value: unknown) {
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(temporary, JSON.stringify(value), {
      mode: 0o600,
      flag: "wx",
    });
    replaceCheckpoint(temporary, file);
  } catch (cause) {
    throw Error("Local research checkpoint could not be saved.", { cause });
  } finally {
    try {
      rmSync(temporary, { force: true });
    } catch {
      // Temporary files never take part in recovery.
    }
  }
}

export function localCheckpoint<Settings, Snapshot>(file: string) {
  function load() {
    const value = readLocalJson<Checkpoint<Settings, Snapshot>>(file);
    if (
      value &&
      (value.version !== 1 ||
        !value.settings ||
        typeof value.revision !== "string" ||
        !Number.isSafeInteger(value.reserved) ||
        value.reserved < 0)
    )
      throw Error("Local research checkpoint is invalid.");
    return value;
  }
  function save(value: Checkpoint<Settings, Snapshot>) {
    writeLocalJson(file, value);
  }
  return { load, save };
}

export function runView(job: RunView, active: boolean): RunView {
  const { revision, state, reason, resumable } = job;
  if (state === "running" && !active)
    return {
      revision,
      state: "interrupted",
      reason:
        "The server stopped during research. Resume from the last saved checkpoint.",
      resumable,
    };
  return { revision, state, reason, resumable };
}

export function interruption(signal: AbortSignal) {
  return signal.reason instanceof Error && signal.reason.name === "TimeoutError"
    ? "Research reached its time limit."
    : signal.reason instanceof Error &&
        signal.reason.message === "User cancelled."
      ? "Research was canceled."
      : "The browser connection closed during research.";
}

export function researchFailure(error: unknown) {
  if (
    error instanceof Error &&
    /^(OpenAI |Per-run OpenAI |Daily OpenAI |Local OpenAI |Agent (context|requested|supplied|tool)|Model returned|Tool returned|Tool evidence|Twelve Data|SEC EDGAR|Comparison omitted|Local research checkpoint|Research (quota|monthly|reached|was canceled)|The browser connection)/.test(
      error.message,
    )
  )
    return error.message.slice(0, 180);
  return "Research stopped because of an unexpected internal error.";
}

export async function reserveRunCall(
  job: { reserved: number },
  ceiling: number,
  save: () => void,
  reserve: () => Promise<void>,
) {
  if (job.reserved >= ceiling) throw Error("Per-run OpenAI budget exhausted.");
  await reserve();
  job.reserved++;
  save();
}
