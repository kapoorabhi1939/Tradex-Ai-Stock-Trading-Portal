// Run only after explicit approval. Never prints credentials or raw provider errors.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import OpenAI from "openai";
import { fetchMarketJson } from "../lib/market-data/transport.ts";
import { configuredModel, estimateUsd } from "../lib/agent-preview/budget.ts";
import { marketParams } from "../lib/agent-preview/live-market.ts";

if (
  process.argv[2] !== "--approved-one-request-per-provider" ||
  process.argv.length !== 3
)
  throw Error("Explicit approval required before running this probe.");

const env = parseEnv(readFileSync(".env.local", "utf8"));
const missing = ["OPENAI_API_KEY", "TWELVE_DATA_API_KEY"].filter(
  (name) => !env[name]?.trim(),
);
if (missing.length) {
  console.log(JSON.stringify({ missing }));
  process.exit(1);
}
let model;
try {
  model = configuredModel(env.TRADEX_AGENT_OPENAI_MODEL ?? env.OPENAI_MODEL);
} catch {
  console.log("Configured model is outside the reviewed pricing allowlist.");
  process.exit(1);
}
const params = {
  ...marketParams({ symbol: "AAPL", start: "2025-11-10", end: "2025-11-14" }),
  outputsize: "5",
};
try {
  const market = await fetchMarketJson(
    "time_series",
    params,
    env.TWELVE_DATA_API_KEY,
  );
  if (
    market.meta?.symbol !== "AAPL" ||
    market.meta?.currency !== "USD" ||
    !["XNAS", "XNGS"].includes(market.meta?.mic_code) ||
    market.meta?.exchange_timezone !== "America/New_York" ||
    market.meta?.interval !== "1day" ||
    !Array.isArray(market.values) ||
    !market.values.length ||
    market.values.length > 5 ||
    !market.values.every(
      (v) =>
        /^2025-11-1[0-4]$/.test(v.datetime) &&
        Number.isFinite(Number(v.close)) &&
        Number(v.close) > 0,
    )
  )
    throw Error("Unexpected market response.");
  console.log(
    JSON.stringify({
      provider: "Twelve Data",
      result: "passed",
      symbol: "AAPL",
      bars: market.values.map(({ datetime, close }) => ({
        date: datetime,
        close: Number(close),
      })),
    }),
  );
} catch {
  console.log(JSON.stringify({ provider: "Twelve Data", result: "failed" }));
  process.exitCode = 1;
}
try {
  const client = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    baseURL: "https://api.openai.com/v1",
    maxRetries: 0,
    timeout: 10_000,
    logLevel: "off",
  });
  const response = await client.responses.create({
    model,
    input: "Reply with the single word OK.",
    store: false,
    reasoning: { effort: "none" },
    max_output_tokens: 32,
  });
  if (
    response.status !== "completed" ||
    response.output_text.trim().toUpperCase() !== "OK" ||
    !response.usage ||
    (response.model !== model && !response.model.startsWith(model + "-"))
  )
    throw Error("Unexpected model response.");
  console.log(
    JSON.stringify({
      provider: "OpenAI",
      result: "passed",
      model: response.model,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      estimatedUsd: estimateUsd(
        model,
        response.usage.input_tokens,
        response.usage.output_tokens,
      ),
    }),
  );
} catch {
  console.log(JSON.stringify({ provider: "OpenAI", result: "failed", model }));
  process.exitCode = 1;
}
