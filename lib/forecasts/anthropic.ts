import "server-only";
import { createAnthropicForecastProvider } from "./provider-core";

export const anthropicForecastProvider = createAnthropicForecastProvider({
  apiKey: process.env.ANTHROPIC_API_KEY ?? "",
  model: process.env.ANTHROPIC_FORECAST_MODEL ?? "claude-sonnet-5",
});
