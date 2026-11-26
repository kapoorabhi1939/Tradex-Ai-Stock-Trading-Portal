export const PLAN_KEYS = ["free", "plus", "pro", "elite"] as const;

export type PlanKey = (typeof PLAN_KEYS)[number];
export type PlanName = "Free" | "Plus" | "Pro" | "Elite";
export type AssetClass =
  | "equity"
  | "etf"
  | "index"
  | "forex"
  | "crypto"
  | "commodity"
  | "option"
  | "future";

export interface Membership {
  billingPlan?: PlanKey;
  plan: PlanKey;
  status: "active" | "past_due" | "canceled";
  startedAt: string;
  currentPeriodEnd: string | null;
}

export interface MembershipTransaction {
  id: string;
  plan: PlanKey;
  amountCents: number;
  currency: "USD";
  status: "pending" | "succeeded" | "failed" | "refunded";
  provider: string;
  createdAt: string;
}

export interface AIUsageSummary {
  period: string;
  used: number;
  allowance: number;
}
