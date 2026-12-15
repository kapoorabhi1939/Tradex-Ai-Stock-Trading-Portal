import { createHash, timingSafeEqual } from "node:crypto";
import { configuredModel } from "./budget";
import { hostedResearchLiveConfigured, hostedMarketExecutionAllowed } from "../hosted-research-policy";

type Environment = Record<string, string | undefined>;
export function liveLimits(env: Environment) {
  const run = Number(env.TRADEX_AGENT_RUN_USD || 0.25);
  const daily = Number(env.TRADEX_AGENT_DAILY_USD || 1);
  const experiment = Number(env.TRADEX_AGENT_OPENAI_BUDGET_USD || 0.25);
  if (
    ![run, daily, experiment].every((n) => Number.isFinite(n) && n > 0) ||
    run > 0.25 ||
    daily > 1 ||
    experiment > 2
  )
    throw Error("Invalid Research Lab budget limits.");
  return { run, daily, experiment };
}

export function liveStatus(env: Environment) {
  const missing = [
    "OPENAI_API_KEY",
    "TWELVE_DATA_API_KEY",
    "TRADEX_AGENT_ACCESS_TOKEN",
    "TRADEX_AGENT_SEC_USER_AGENT",
  ].filter((name) => !env[name]?.trim());
  let configurationValid = false;
  try {
    liveLimits(env);
    configuredModel(env.TRADEX_AGENT_OPENAI_MODEL ?? env.OPENAI_MODEL);
    const contact = env.TRADEX_AGENT_SEC_USER_AGENT?.trim() ?? "";
    const credits = Number(env.TRADEX_AGENT_MARKET_CREDITS_PER_MINUTE || 1);
    const dailyCredits = Number(env.TRADEX_AGENT_MARKET_CREDITS_PER_DAY || 15);
    configurationValid =
      (env.TRADEX_AGENT_ACCESS_TOKEN?.length ?? 0) >= 32 &&
      (env.TRADEX_AGENT_ACCESS_TOKEN?.length ?? 0) <= 200 &&
      /^[\x21-\x7e]{32,200}$/.test(env.TRADEX_AGENT_ACCESS_TOKEN ?? "") &&
      /^[\x20-\x7e]{8,160}$/.test(contact) &&
      /\b[^\s@]+@[^\s@]+\.[^\s@]+\b/.test(contact) &&
      Number.isInteger(credits) &&
      credits >= 1 &&
      credits <= 7 &&
      Number.isInteger(dailyCredits) &&
      dailyCredits >= 1 &&
      dailyCredits <= 750;
  } catch {}
  return {
    missing,
    configurationValid,
    enabled:
      configurationValid &&
      !missing.length &&
      ((env.NODE_ENV === "development" && env.TRADEX_RESEARCH_RUNTIME !== "self-hosted") ||
        (hostedResearchLiveConfigured(env) && hostedMarketExecutionAllowed(env))) &&
      !env.VERCEL &&
      !env.NETLIFY &&
      env.TRADEX_DEMO_DEPLOYMENT !== "isolated" &&
      env.TRADEX_AGENT_EXTERNAL_AUTHORIZED === "true" &&
      env.TRADEX_AGENT_OPENAI === "true" &&
      env.TRADEX_AGENT_TWELVE_DATA === "true",
  };
}

export const tokenFingerprint = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export function checkLabToken(
  authorization: string | null,
  expected: string | undefined,
) {
  const match = /^Bearer ([\x21-\x7e]{32,200})$/.exec(authorization ?? "");
  if (!match || !expected || expected.length < 32) return false;
  return timingSafeEqual(
    Buffer.from(tokenFingerprint(match[1]), "hex"),
    Buffer.from(tokenFingerprint(expected), "hex"),
  );
}
