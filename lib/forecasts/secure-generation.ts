import { randomUUID } from "node:crypto";
import type { TechnicalSnapshot } from "../technical-analysis";
import type { ForecastProvider, ForecastResult, Forecast } from "./types";
import { normalizeExternalForecast } from "./schema";
export type SecureRequest = {
  userId: string;
  requestId: string;
  symbol: string;
  provider: "openai" | "anthropic";
  model: string;
  snapshotAt: string;
  developmentOverride: boolean;
};
export type Reservation = {
  status: string;
  reservationId?: string;
  forecast?: unknown;
  unlimited?: boolean;
};
export interface ForecastSecurityStore {
  reserve(request: SecureRequest): Promise<Reservation>;
  start(request: SecureRequest): Promise<boolean>;
  complete(
    request: SecureRequest,
    receipt: string,
    forecast: Forecast,
  ): Promise<boolean>;
  fail(
    request: SecureRequest,
    disposition: "confirmed" | "ambiguous",
  ): Promise<void>;
  usage(userId: string): Promise<{
    used: number;
    reserved: number;
    allowance: number;
    period: string;
  }>;
}
const unavailable = (
  provider: "openai" | "anthropic",
  message: string,
): ForecastResult => ({ provider, status: "unavailable", message });
export async function secureExternalForecast(options: {
  userId: string;
  provider: ForecastProvider;
  snapshot: TechnicalSnapshot;
  store: ForecastSecurityStore | null;
  developmentOverride?: boolean;
  requestId?: string;
}): Promise<ForecastResult> {
  const { provider, snapshot, store } = options;
  if (provider.id === "tradex")
    throw Error("External security flow requires an external provider");
  const providerId = provider.id;
  if (!provider.configured()) return provider.forecast(snapshot);
  if (!store || !provider.model)
    return unavailable(
      providerId,
      "Secure AI generation is unavailable. Configure server access and apply the AI security migration.",
    );
  const request: SecureRequest = {
    userId: options.userId,
    requestId: options.requestId ?? randomUUID(),
    symbol: snapshot.symbol,
    provider: providerId,
    model: provider.model,
    snapshotAt: snapshot.marketDataTimestamp,
    developmentOverride: options.developmentOverride ?? false,
  };
  let dispatched = false,
    reserved = false;
  try {
    const lease = await store.reserve(request);
    if (lease.status === "cached") {
      const value = lease.forecast as Record<string, unknown>;
      if (
        !value ||
        value.provider !== providerId ||
        typeof value.model !== "string" ||
        value.marketDataTimestamp !== snapshot.marketDataTimestamp
      )
        throw Error("Invalid trusted cache identity");
      return {
        provider: providerId,
        status: "available",
        cached: true,
        forecast: normalizeExternalForecast(value, {
          provider: providerId,
          model: value.model,
          snapshot,
          generatedAt:
            typeof value.generatedAt === "string"
              ? value.generatedAt
              : undefined,
        }),
      };
    }
    if (lease.status === "quota_exhausted")
      return unavailable(
        providerId,
        "Your monthly AI forecast allowance has been used. Tradex Forecast remains available.",
      );
    if (
      lease.status !== "reserved" ||
      lease.reservationId !== request.requestId
    )
      return unavailable(
        providerId,
        lease.status === "configuration_error"
          ? "The database has not authorized local unlimited mode."
          : "A forecast is already in progress or its reservation has ended. Retry shortly.",
      );
    reserved = true;
    if (!(await store.start(request)))
      return unavailable(
        providerId,
        "The AI reservation could not be started. No provider request was made.",
      );
    dispatched = true;
    const result = await provider.forecast(snapshot);
    if (result.status !== "available") {
      await store.fail(request, result.failureDisposition ?? "ambiguous");
      return {
        provider: providerId,
        status: result.status,
        message:
          result.message +
          (result.failureDisposition === "confirmed"
            ? ""
            : " An uncertain provider dispatch may count toward your allowance."),
      };
    }
    if (
      result.provider !== providerId ||
      result.forecast.provider !== providerId ||
      result.forecast.marketDataTimestamp !== snapshot.marketDataTimestamp ||
      !result.providerReceipt ||
      !/^[-A-Za-z0-9_.:]{1,200}$/.test(result.providerReceipt)
    )
      throw Error("Missing trusted provider receipt");
    const forecast = normalizeExternalForecast(result.forecast, {
      provider: providerId,
      model: result.forecast.model,
      snapshot,
      generatedAt: result.forecast.generatedAt,
    });
    if (!(await store.complete(request, result.providerReceipt, forecast)))
      throw Error("Trusted completion was not committed");
    // Never serialize private dispatch/receipt metadata into client props.
    return { provider: providerId, status: "available", forecast };
  } catch {
    if (reserved)
      try {
        await store.fail(request, dispatched ? "ambiguous" : "confirmed");
      } catch {
        /* Fail closed; persisted lease/expiry is authoritative. */
      }
    return unavailable(
      providerId,
      dispatched
        ? "The forecast could not be securely recorded. An uncertain dispatch may count toward your allowance; retrying will reuse a committed cache result when available."
        : "Secure generation is unavailable. No provider request was made. Try again shortly.",
    );
  }
}
