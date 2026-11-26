import { effectivePlan } from "./effective-plan";
import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import {
  getAIForecastAllowance,
  getEntitlements as getPlanEntitlements,
  normalizePlan,
} from "./entitlements";
import type {
  AIUsageSummary,
  Membership,
  MembershipTransaction,
  PlanKey,
} from "./types";

function monthPeriod(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

export const getUserPlan = cache(async (): Promise<Membership> => {
  const { db, user } = await requireUser();
  const result = await db
    .from("memberships")
    .select("plan,status,started_at,current_period_end")
    .eq("user_id", user.id)
    .maybeSingle();

  if (result.error) {
    throw new Error(
      "Membership data could not be loaded. Apply the Tradex V2 Supabase migration and retry.",
    );
  }

  const row = result.data;
  return {
    billingPlan: normalizePlan(row?.plan),
    plan: effectivePlan({
      plan: normalizePlan(row?.plan),
      status: row?.status ?? "active",
      currentPeriodEnd: row?.current_period_end ?? null,
    }),
    status:
      row?.status === "past_due" || row?.status === "canceled"
        ? row.status
        : "active",
    startedAt: row?.started_at ?? new Date(0).toISOString(),
    currentPeriodEnd: row?.current_period_end ?? null,
  };
});

export const getEntitlements = cache(async () => {
  const membership = await getUserPlan();
  return getPlanEntitlements(membership.plan);
});

export const getAIUsage = cache(async (): Promise<AIUsageSummary> => {
  const [{ db, user }, membership] = await Promise.all([
    requireUser(),
    getUserPlan(),
  ]);
  const period = monthPeriod();
  const result = await db
    .from("ai_usage")
    .select("provider,request_count")
    .eq("user_id", user.id)
    .eq("period_month", `${period}-01`);
  if (result.error) {
    throw new Error("AI usage could not be loaded.");
  }
  return {
    period,
    used: (result.data ?? []).reduce(
      (sum, row) => sum + Number(row.request_count ?? 0),
      0,
    ),
    allowance: getAIForecastAllowance(membership.plan),
  };
});

export const getBillingHistory = cache(
  async (): Promise<MembershipTransaction[]> => {
    const { db, user } = await requireUser();
    const result = await db
      .from("membership_transactions")
      .select("id,plan,amount_cents,currency,status,provider,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (result.error) throw new Error("Billing history could not be loaded.");
    return (result.data ?? []).map((row) => ({
      id: row.id as string,
      plan: normalizePlan(row.plan),
      amountCents: Number(row.amount_cents),
      currency: "USD" as const,
      status: row.status as MembershipTransaction["status"],
      provider: row.provider as string,
      createdAt: row.created_at as string,
    }));
  },
);

export async function getMembershipContext(): Promise<{
  membership: Membership;
  usage: AIUsageSummary;
  transactions: MembershipTransaction[];
}> {
  const [membership, usage, transactions] = await Promise.all([
    getUserPlan(),
    getAIUsage(),
    getBillingHistory(),
  ]);
  return { membership, usage, transactions };
}

export function userCanRequestExternalForecast(
  plan: PlanKey,
  used: number,
): boolean {
  return used < getAIForecastAllowance(plan);
}
