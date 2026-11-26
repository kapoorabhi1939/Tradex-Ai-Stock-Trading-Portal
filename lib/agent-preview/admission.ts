import { algoPreviewAllowed } from "../algo-preview/access";
import type { LabInput } from "./contracts";

type Environment = Record<string, string | undefined>;

export function labRequestAllowed(request: Request, env: Environment) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const forwarded = request.headers.get("x-forwarded-host");
  return (
    algoPreviewAllowed(env, host) &&
    (!forwarded || algoPreviewAllowed(env, forwarded)) &&
    request.headers.get("x-tradex-agent-lab") === "1" &&
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ===
      "application/json" &&
    (!origin || origin === `http://${host}` || origin === `https://${host}`) &&
    !["cross-site", "same-site"].includes(
      request.headers.get("sec-fetch-site") ?? "",
    )
  );
}

export function labCapabilities(env: Environment) {
  const approved =
    env.NODE_ENV === "development" &&
    !env.VERCEL &&
    !env.NETLIFY &&
    env.TRADEX_AGENT_EXTERNAL_AUTHORIZED === "true";
  return {
    openai: !!(
      approved &&
      env.TRADEX_AGENT_OPENAI === "true" &&
      env.OPENAI_API_KEY?.trim()
    ),
    market: !!(
      approved &&
      env.TRADEX_AGENT_TWELVE_DATA === "true" &&
      env.TWELVE_DATA_API_KEY?.trim()
    ),
  };
}

export function runAllowed(
  input: LabInput,
  capabilities: ReturnType<typeof labCapabilities>,
) {
  return (
    (input.reasoning === "mock" || capabilities.openai) &&
    (input.data === "fixture" || capabilities.market)
  );
}

export function singleRun() {
  let active = false;
  return {
    acquire() {
      if (active) return null;
      active = true;
      let released = false;
      return () => {
        if (!released) active = false;
        released = true;
      };
    },
  };
}
