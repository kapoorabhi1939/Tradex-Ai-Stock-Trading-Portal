import "server-only";
import { isolatedDemoDeployment } from "../deployment-mode";
import { createOpenAIForecastProvider } from "./provider-core";

export const openAIForecastProvider = createOpenAIForecastProvider({
  apiKey: isolatedDemoDeployment() ? "" : (process.env.OPENAI_API_KEY ?? ""),
  model: process.env.OPENAI_MODEL?.trim() || "gpt-5.6-luna",
});
