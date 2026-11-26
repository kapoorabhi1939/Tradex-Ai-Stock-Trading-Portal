import { internalProviderAllowed } from "../internal-testing";
import OpenAI from "openai";
import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import { buildForecastInput, buildOpenAIForecastInput } from "./prompt";
import {
  externalForecastJsonSchema,
  normalizeExternalForecast,
  openAIForecastJsonSchema,
} from "./schema";
import type { ForecastProvider, ForecastResult } from "./types";

export type ProviderOptions = {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => Date;
};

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
  disposition?: "confirmed" | "ambiguous",
): ForecastResult {
  return {
    provider,
    status,
    message,
    failureDisposition:
      disposition ??
      (status === "not_connected" || status === "rate_limited"
        ? "confirmed"
        : "ambiguous"),
  };
}

export function createOpenAIForecastProvider(
  options: ProviderOptions,
): ForecastProvider {
  return {
    id: "openai",
    label: "ChatGPT",
    model: options.model,
    configured: () =>
      Boolean(options.apiKey.trim()) && internalProviderAllowed(),
    async forecast(snapshot: TechnicalSnapshot): Promise<ForecastResult> {
      if (!internalProviderAllowed() || !options.apiKey.trim())
        return failure(
          "openai",
          "not_connected",
          "Connect the OpenAI API to enable independent AI market analysis and forecasting.",
        );

      const client = new OpenAI({
        apiKey: options.apiKey,
        fetch: options.fetchImpl,
        timeout: options.timeoutMs ?? 45_000,
        maxRetries: 0,
      });

      try {
        const response = await client.responses.create({
          model: options.model,
          store: false,
          input: buildOpenAIForecastInput(snapshot),
          max_output_tokens: 1_800,
          text: {
            format: {
              type: "json_schema",
              name: "tradex_market_forecast",
              strict: true,
              schema: openAIForecastJsonSchema,
            },
          },
        });
        if (response.status !== "completed" || !response.output_text)
          throw new Error("Missing completed structured output.");
        const forecast = normalizeExternalForecast(
          JSON.parse(response.output_text),
          {
            provider: "openai",
            model: response.model || options.model,
            snapshot,
            generatedAt: (options.now ?? (() => new Date()))().toISOString(),
            researchPerformed: false,
          },
        );
        return {
          provider: "openai",
          status: "available",
          forecast,
          providerReceipt: response.id,
        };
      } catch (error) {
        if (error instanceof OpenAI.RateLimitError)
          return failure(
            "openai",
            "rate_limited",
            "ChatGPT forecasting is rate limited or the OpenAI account has insufficient credits. Try again later.",
          );
        if (
          error instanceof OpenAI.AuthenticationError ||
          error instanceof OpenAI.PermissionDeniedError
        )
          return failure(
            "openai",
            "unavailable",
            "ChatGPT configuration was rejected. Check the server-side OpenAI credentials.",
            "confirmed",
          );
        if (
          error instanceof OpenAI.APIConnectionTimeoutError ||
          (error instanceof Error && error.name === "AbortError")
        )
          return failure(
            "openai",
            "unavailable",
            "ChatGPT forecasting timed out. Try again shortly.",
          );
        if (error instanceof OpenAI.APIError)
          return failure(
            "openai",
            "unavailable",
            "ChatGPT forecasting is temporarily unavailable.",
            error.status !== undefined &&
              error.status >= 400 &&
              error.status < 500
              ? "confirmed"
              : "ambiguous",
          );
        return failure(
          "openai",
          "invalid_response",
          "ChatGPT returned an unusable forecast. Try again.",
        );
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
    model: options.model,
    configured: () =>
      Boolean(options.apiKey.trim()) && internalProviderAllowed(),
    async forecast(snapshot: TechnicalSnapshot): Promise<ForecastResult> {
      if (!internalProviderAllowed() || !options.apiKey.trim())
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
            response.status >= 400 && response.status < 500
              ? "confirmed"
              : "ambiguous",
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
        return {
          provider: "anthropic",
          status: "available",
          forecast,
          providerReceipt: typeof body.id === "string" ? body.id : undefined,
        };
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
