import "server-only";
import { createOpenAIForecastProvider } from "./provider-core";

export const openAIForecastProvider = createOpenAIForecastProvider({
  apiKey: process.env.OPENAI_API_KEY ?? "",
  model: process.env.OPENAI_FORECAST_MODEL ?? "gpt-5.6-luna",
});
