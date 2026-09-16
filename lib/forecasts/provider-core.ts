import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import { buildForecastInput } from "./prompt";
import {
  externalForecastJsonSchema,
  normalizeExternalForecast,
} from "./schema";
import type { ForecastProvider, ForecastResult } from "./types";

export type ProviderOptions = {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => Date;
};

function openAIOutputText(body: Record<string, unknown>) {
  if (typeof body.output_text === "string") return body.output_text;
  if (!Array.isArray(body.output)) return "";
  for (const item of body.output) {
    if (!item || typeof item !== "object") continue;
    const content = (item as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (
        block &&
        typeof block === "object" &&
        (block as { type?: unknown }).type === "output_text" &&
        typeof (block as { text?: unknown }).text === "string"
      )
        return (block as { text: string }).text;
    }
  }
  return "";
}

function anthropicOutputText(body: Record<string, unknown>) {
  if (!Array.isArray(body.content)) return "";
  const text = body.content.find(
    (block) =>
      block &&
      typeof block === "object" &&
      (block as { type?: unknown }).type === "text" &&
      typeof (block as { text?: unknown }).text === "string",
  ) as { text?: string } | undefined;
  return text?.text ?? "";
}

function failure(
  provider: "openai" | "anthropic",
  status: Exclude<ForecastResult["status"], "available">,
  message: string,
): ForecastResult {
  return { provider, status, message };
}

export function createOpenAIForecastProvider(
  options: ProviderOptions,
): ForecastProvider {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 45_000;
  return {
    id: "openai",
    label: "ChatGPT",
    configured: () => Boolean(options.apiKey.trim()),
    async forecast(snapshot: TechnicalSnapshot): Promise<ForecastResult> {
      if (!options.apiKey.trim())
        return failure(
          "openai",
          "not_connected",
          "Connect the OpenAI API to enable independent AI market research and forecasting.",
        );
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(
          "https://api.openai.com/v1/responses",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${options.apiKey}`,
              "Content-Type": "application/json",
            },
            signal: controller.signal,
            body: JSON.stringify({
              model: options.model,
              store: false,
              tools: [{ type: "web_search" }],
              input: buildForecastInput(snapshot),
              text: {
                format: {
                  type: "json_schema",
                  name: "tradex_market_forecast",
                  strict: true,
                  schema: externalForecastJsonSchema,
                },
              },
            }),
          },
        );
        if (response.status === 429)
          return failure(
            "openai",
            "rate_limited",
            "ChatGPT forecasting is temporarily rate limited.",
          );
        if (!response.ok)
          return failure(
            "openai",
            "unavailable",
            "ChatGPT forecasting is temporarily unavailable.",
          );
        const body = (await response.json()) as Record<string, unknown>;
        const text = openAIOutputText(body);
        if (!text) throw new Error("Missing structured output.");
        const forecast = normalizeExternalForecast(JSON.parse(text), {
          provider: "openai",
          model:
            typeof body.model === "string" && body.model
              ? body.model
              : options.model,
          snapshot,
          generatedAt: (options.now ?? (() => new Date()))().toISOString(),
        });
        return { provider: "openai", status: "available", forecast };
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError")
          return failure(
            "openai",
            "unavailable",
            "ChatGPT forecasting timed out. Try again shortly.",
          );
        return failure(
          "openai",
          "invalid_response",
          "ChatGPT returned an unusable forecast.",
        );
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

export function createAnthropicForecastProvider(
  options: ProviderOptions,
): ForecastProvider {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 45_000;
  return {
    id: "anthropic",
    label: "Claude",
    configured: () => Boolean(options.apiKey.trim()),
    async forecast(snapshot: TechnicalSnapshot): Promise<ForecastResult> {
      if (!options.apiKey.trim())
        return failure(
          "anthropic",
          "not_connected",
          "Connect the Anthropic API to enable independent AI market research and forecasting.",
        );
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(
          "https://api.anthropic.com/v1/messages",
          {
            method: "POST",
            headers: {
              "x-api-key": options.apiKey,
              "anthropic-version": "2023-06-01",
              "Content-Type": "application/json",
            },
            signal: controller.signal,
            body: JSON.stringify({
              model: options.model,
              max_tokens: 4096,
              system:
                "You are the Claude forecast provider inside Tradex. Work independently and do not assume another model's conclusion.",
              messages: [
                { role: "user", content: buildForecastInput(snapshot) },
              ],
              tools: [
                {
                  type: "web_search_20260318",
                  name: "web_search",
                  max_uses: 6,
                },
              ],
              output_config: {
                format: {
                  type: "json_schema",
                  schema: externalForecastJsonSchema,
                },
              },
            }),
          },
        );
        if (response.status === 429)
          return failure(
            "anthropic",
            "rate_limited",
            "Claude forecasting is temporarily rate limited.",
          );
        if (!response.ok)
          return failure(
            "anthropic",
            "unavailable",
            "Claude forecasting is temporarily unavailable.",
          );
        const body = (await response.json()) as Record<string, unknown>;
        if (body.stop_reason === "refusal" || body.stop_reason === "max_tokens")
          throw new Error("Incomplete structured output.");
        const text = anthropicOutputText(body);
        if (!text) throw new Error("Missing structured output.");
        const forecast = normalizeExternalForecast(JSON.parse(text), {
          provider: "anthropic",
          model:
            typeof body.model === "string" && body.model
              ? body.model
              : options.model,
          snapshot,
          generatedAt: (options.now ?? (() => new Date()))().toISOString(),
        });
        return { provider: "anthropic", status: "available", forecast };
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError")
          return failure(
            "anthropic",
            "unavailable",
            "Claude forecasting timed out. Try again shortly.",
          );
        return failure(
          "anthropic",
          "invalid_response",
          "Claude returned an unusable forecast.",
        );
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
