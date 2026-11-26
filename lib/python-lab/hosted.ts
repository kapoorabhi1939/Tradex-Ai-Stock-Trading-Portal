import { createHmac, randomUUID } from "node:crypto";
import { internalUserAllowed, validInternalPreview } from "../internal-testing";
import type { Candle } from "../algo-preview/types";
import type { PythonResult, PythonSettings } from "./contracts";
type Environment = Record<string, string | undefined>;
export async function runHostedPython(
  config: PythonSettings,
  candles: Candle[],
  userId: string,
  signal?: AbortSignal,
  env: Environment = process.env,
  fetcher: typeof fetch = fetch,
): Promise<PythonResult> {
  if (!validInternalPreview(env) || !internalUserAllowed(userId, env))
    throw Error("Python internal testing access is unavailable.");
  const secret = env.TRADEX_PYTHON_WORKER_SECRET ?? "";
  const host = env.VERCEL_URL ?? "";
  if (secret.length < 32 || !/^[a-z0-9-]+\.vercel\.app$/.test(host))
    throw Error("The hosted Python adapter is not configured.");
  const body = JSON.stringify({ userId, config, candles });
  if (Buffer.byteLength(body) > 600000)
    throw Error("The price dataset exceeds the compute limit.");
  const timestamp = String(Math.floor(Date.now() / 1000)),
    nonce = randomUUID();
  const signature = createHmac("sha256", secret)
    .update(timestamp + "." + nonce + ".")
    .update(body)
    .digest("hex");
  let response: Response;
  try {
    response = await fetcher("https://" + host + "/api/python-backtest", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        "x-tradex-time": timestamp,
        "x-tradex-nonce": nonce,
        "x-tradex-signature": signature,
        ...(env.VERCEL_AUTOMATION_BYPASS_SECRET
          ? {
              "x-vercel-protection-bypass": env.VERCEL_AUTOMATION_BYPASS_SECRET,
            }
          : {}),
      },
      body,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    });
  } catch {
    throw Error(
      "The hosted Python calculation timed out or could not be reached.",
    );
  }
  if (!response.ok)
    throw Error(
      response.status === 429
        ? "Another Python calculation is active. Retry shortly."
        : "The hosted Python function could not calculate this request.",
    );
  const reader = response.body?.getReader();
  if (!reader) throw Error("Python returned an invalid result.");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 2000000) {
        await reader.cancel();
        throw Error("The Python result exceeded the output limit.");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  let result: PythonResult;
  try {
    result = JSON.parse(Buffer.concat(chunks).toString("utf8")) as PythonResult;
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
        (v) => v === null || (typeof v === "number" && Number.isFinite(v)),
      ) ||
      result.equity.some(
        (p) => !Number.isFinite(p.equity) || !Number.isFinite(p.benchmark),
      )
    )
      throw Error();
  } catch {
    throw Error("Python returned an invalid result.");
  }
  return result;
}
