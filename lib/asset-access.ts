import type { MarketAsset, MarketInstrument } from "./market-data/types";
import type { PlanKey, PlanName } from "./membership/types";
import {
  assetClassForInstrumentType,
  canAccessAssetClass,
  minimumPlanForAssetClass,
} from "./membership/entitlements";

type AccessibleAsset =
  | { status: "available"; instrument: MarketInstrument; asset: MarketAsset }
  | {
      status: "restricted";
      instrument: MarketInstrument;
      requiredPlan: Exclude<PlanName, "Free">;
    }
  | { status: "unavailable" };

// Server callers supply the authenticated user's effective plan and server-only
// adapters. Resolve category access before requesting quotes or price history.
export async function loadAccessibleAsset(
  symbol: string,
  plan: PlanKey,
  adapters: {
    instrument: (symbol: string) => Promise<MarketInstrument | null>;
    asset: (symbol: string) => Promise<MarketAsset>;
  },
): Promise<AccessibleAsset> {
  const instrument = await adapters.instrument(symbol);
  const assetClass = instrument
    ? assetClassForInstrumentType(instrument.type)
    : null;
  if (!instrument || !assetClass) return { status: "unavailable" };
  if (!canAccessAssetClass(plan, assetClass)) {
    const requiredPlan = minimumPlanForAssetClass(assetClass);
    if (!requiredPlan || requiredPlan === "Free") return { status: "unavailable" };
    return { status: "restricted", instrument, requiredPlan };
  }
  return {
    status: "available",
    instrument,
    asset: await adapters.asset(symbol),
  };
}
