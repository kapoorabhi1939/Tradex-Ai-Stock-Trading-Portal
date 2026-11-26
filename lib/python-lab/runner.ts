import "server-only";
import { validInternalPreview } from "../internal-testing";
import { runHostedPython } from "./hosted";
import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Candle } from "../algo-preview/types";
import type { PythonSettings, PythonResult } from "./contracts";

const lock = path.resolve(".cache/python-lab/compute.lock");
export async function runPython(
  config: PythonSettings,
  candles: Candle[],
  signal?: AbortSignal,
  userId?: string,
): Promise<PythonResult> {
  if (process.env.VERCEL) {
    if (!validInternalPreview() || !userId)
      throw Error("Python requires an approved hosted compute adapter.");
    return runHostedPython(config, candles, userId, signal);
  }
  const payload = JSON.stringify({ config, candles });
  if (Buffer.byteLength(payload) > 600_000)
    throw Error("The price dataset exceeds the compute limit.");
  await mkdir(path.dirname(lock), { recursive: true });
  try {
    await mkdir(lock);
  } catch {
    throw Error(
      "Another Python calculation is active. Retry when it finishes. A server restart may require checking the documented stale-lock recovery.",
    );
  }
  const lease = randomUUID();
  try {
    await writeFile(
      path.join(lock, "owner.json"),
      JSON.stringify({ process: process.pid, lease }),
      { mode: 0o600 },
    );
    const local = path.resolve(
      ".venv",
      process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
    );
    const executable =
      process.env.TRADEX_PYTHON_EXECUTABLE ||
      (existsSync(local) ? local : "python3");
    const child = spawn(
      executable,
      ["-I", "-B", path.resolve("python/runner.py")],
      {
        shell: false,
        windowsHide: true,
        env: {
          NODE_ENV: process.env.NODE_ENV,
          PATH: process.env.PATH,
          SYSTEMROOT: process.env.SYSTEMROOT,
          TEMP: process.env.TEMP,
          OPENBLAS_NUM_THREADS: "1",
          OMP_NUM_THREADS: "1",
          MKL_NUM_THREADS: "1",
          PYTHONDONTWRITEBYTECODE: "1",
        },
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    return await new Promise<PythonResult>((resolve, reject) => {
      let body = "";
      let failure: string | undefined;
      const abort = () => {
        failure = "The Python calculation was interrupted.";
        child.kill("SIGKILL");
      };
      const timeout = setTimeout(() => {
        failure = "The Python calculation exceeded its 15-second time limit.";
        child.kill("SIGKILL");
      }, 15_000);
      signal?.addEventListener("abort", abort, { once: true });
      if (signal?.aborted) abort();
      child.stdout.on("data", (chunk: Buffer) => {
        if (body.length + chunk.length > 2_000_000) {
          failure = "The Python result exceeded the output limit.";
          child.kill("SIGKILL");
        } else body += chunk.toString("utf8");
      });
      child.stderr.on("data", () => {}); // Python paths and dependency diagnostics stay private.
      child.once("error", () => {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", abort);
        reject(
          Error(
            "Python is unavailable. Configure the server’s Python environment.",
          ),
        );
      });
      child.once("close", (code) => {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", abort);
        if (failure || code !== 0)
          return reject(
            Error(
              failure ??
                "Python could not calculate this test. Check the dates, warmup and server dependencies.",
            ),
          );
        try {
          const result = JSON.parse(body) as PythonResult;
          if (
            result.version !== 1 ||
            result.engine !== "Python · Pandas + NumPy" ||
            JSON.stringify(result.config) !== JSON.stringify(config) ||
            !Array.isArray(result.equity) ||
            result.equity.length < 2 ||
            result.equity.length > 2000 ||
            !Array.isArray(result.orders) ||
            result.orders.length > 2000 ||
            !Object.values(result.metrics).every(
              (value) =>
                value === null ||
                (typeof value === "number" && Number.isFinite(value)),
            ) ||
            result.equity.some(
              (point) =>
                !Number.isFinite(point.equity) ||
                !Number.isFinite(point.benchmark),
            )
          )
            throw Error();
          resolve(result);
        } catch {
          reject(Error("Python returned an invalid result."));
        }
      });
      child.stdin.on("error", () => {});
      child.stdin.end(payload);
    });
  } finally {
    // This path is fixed beneath the workspace and belongs to this invocation.
    try {
      const owner = JSON.parse(
        await readFile(path.join(lock, "owner.json"), "utf8"),
      );
      if (owner.lease === lease)
        await rm(lock, { recursive: true, force: true });
    } catch {
      /* An interrupted process leaves its lease for explicit operator recovery. */
    }
  }
}
