import type { AssetClass, PlanKey, PlanName } from "./types";

export interface PlanEntitlements {
  name: PlanName;
  externalForecastsPerMonth: number;
  alertLimit: number;
  advancedAnalytics: boolean;
  assetClasses: readonly AssetClass[];
}

export const planEntitlements: Record<PlanKey, PlanEntitlements> = {
  free: {
    name: "Free",
    externalForecastsPerMonth: 2,
    alertLimit: 5,
    advancedAnalytics: false,
    assetClasses: ["equity"],
  },
  plus: {
    name: "Plus",
    externalForecastsPerMonth: 10,
    alertLimit: 20,
    advancedAnalytics: false,
    assetClasses: ["equity", "etf", "index"],
  },
  pro: {
    name: "Pro",
    externalForecastsPerMonth: 40,
    alertLimit: 100,
    advancedAnalytics: true,
    assetClasses: ["equity", "etf", "index", "forex", "crypto", "commodity"],
  },
  elite: {
    name: "Elite",
    externalForecastsPerMonth: 100,
    alertLimit: 250,
    advancedAnalytics: true,
    assetClasses: ["equity", "etf", "index", "forex", "crypto", "commodity"],
  },
};

export function normalizePlan(value: unknown): PlanKey {
  return value === "plus" || value === "pro" || value === "elite"
    ? value
    : "free";
}

export function getEntitlements(plan: PlanKey): PlanEntitlements {
  return planEntitlements[plan];
}

export function canAccessAssetClass(
  plan: PlanKey,
  assetClass: AssetClass,
): boolean {
  return getEntitlements(plan).assetClasses.includes(assetClass);
}

export function canUseAIComparison(plan: PlanKey): boolean {
  return getAIForecastAllowance(plan) > 0;
}

export function getAIForecastAllowance(plan: PlanKey): number {
  return getEntitlements(plan).externalForecastsPerMonth;
}

export function getAlertLimit(plan: PlanKey): number {
  return getEntitlements(plan).alertLimit;
}

export function canAccessAdvancedAnalytics(plan: PlanKey): boolean {
  return getEntitlements(plan).advancedAnalytics;
}

export function planName(plan: PlanKey): PlanName {
  return getEntitlements(plan).name;
}

export function assetClassForInstrumentType(type: string): AssetClass | null {
  const normalized = type.trim().toLowerCase();
  if (normalized === "equity") return "equity";
  if (normalized === "etf") return "etf";
  if (normalized === "index") return "index";
  if (normalized === "forex") return "forex";
  if (normalized === "crypto") return "crypto";
  if (normalized === "commodity") return "commodity";
  if (normalized === "option") return "option";
  if (normalized === "future") return "future";
  return null;
}

export function minimumPlanForAssetClass(assetClass: AssetClass): PlanName | null {
  return Object.values(planEntitlements).find(tier => tier.assetClasses.includes(assetClass))?.name ?? null;
}

export function nextCapacity(metric: "alertLimit" | "externalForecastsPerMonth", used: number) {
  const tier = Object.values(planEntitlements).find(t => t[metric] > used);
  if (!tier || tier.name === "Free") return null;
  return { name: tier.name, capacity: tier[metric] };
}
