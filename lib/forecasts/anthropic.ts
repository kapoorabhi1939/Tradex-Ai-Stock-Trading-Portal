import "server-only";
import { isolatedDemoDeployment } from "../deployment-mode";
import { createAnthropicForecastProvider } from "./provider-core";

export const anthropicForecastProvider = createAnthropicForecastProvider({
  apiKey: isolatedDemoDeployment() ? "" : (process.env.ANTHROPIC_API_KEY ?? ""),
  model: process.env.ANTHROPIC_FORECAST_MODEL ?? "claude-sonnet-5",
});
