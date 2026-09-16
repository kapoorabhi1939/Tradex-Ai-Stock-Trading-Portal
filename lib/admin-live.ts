import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { adminConfigured, isAdminEmail } from "@/lib/admin";
import { normalizePlan } from "@/lib/membership/entitlements";
import type { PlanKey } from "@/lib/membership/types";

export interface AdminOverviewData {
  totalUsers: number;
  newUsers30Days: number;
  activeMemberships: number;
  canceledMemberships: number;
  pastDueMemberships: number;
  expiredMemberships: number;
  freeUsers: number;
  plusUsers: number;
  proUsers: number;
  eliteUsers: number;
  successfulTransactions: number;
  recognizedRevenueCents: number;
  aiRequestsThisMonth: number;
  activeForecastCacheEntries: number;
  watchlistEntries: number;
  portfolioHoldings: number;
  activeAlerts: number;
  aiForecastsGenerated: number;
  openAIForecasts: number;
  anthropicForecasts: number;
}

export interface AdminUserRow {
  userId: string;
  email: string;
  displayName: string;
  createdAt: string;
  plan: PlanKey;
  membershipStatus: string;
  watchlistItems: number;
  holdings: number;
  alerts: number;
  aiRequests: number;
}

export interface AdminMembershipRow {
  userId: string;
  email: string;
  plan: PlanKey;
  status: string;
  startedAt: string;
  currentPeriodEnd: string | null;
}

export interface AdminTransactionRow {
  id: string;
  userId: string;
  email: string;
  plan: PlanKey;
  amountCents: number;
  currency: string;
  status: string;
  provider: string;
  createdAt: string;
}

export interface AdminAIStatusData {
  requestsThisMonth: number;
  openAIRequestsThisMonth: number;
  anthropicRequestsThisMonth: number;
  usersWithUsageThisMonth: number;
  cachedForecasts: number;
  activeCachedForecasts: number;
  openAICacheEntries: number;
  anthropicCacheEntries: number;
  openAIConfigured: boolean;
  anthropicConfigured: boolean;
  openAIModel: string;
  anthropicModel: string;
}

export interface AdminAnalyticsData {
  usersLast30Days: number;
  watchlistItems: number;
  portfolioHoldings: number;
  activeAlerts: number;
  triggeredAlerts: number;
}

function liveAdminError(detail?: string) {
  return new Error(
    `Live admin data is unavailable. Apply the Tradex V2 migration and seed the configured admin email in tradex_admins.${detail ? ` ${detail}` : ""}`,
  );
}

export const requireLiveAdmin = cache(async () => {
  const { db, user } = await requireUser();
  if (!adminConfigured() || !isAdminEmail(user.email)) {
    throw liveAdminError("The server allowlist denied this account.");
  }
  const result = await db.rpc("tradex_is_admin");
  if (result.error || result.data !== true) {
    throw liveAdminError("The database allowlist denied this account.");
  }
  return { db, user };
});

function numberValue(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export const getAdminOverview = cache(async (): Promise<AdminOverviewData> => {
  const { db } = await requireLiveAdmin();
  const result = await db.rpc("admin_overview");
  if (result.error || !result.data) throw liveAdminError();
  const row = result.data as Record<string, unknown>;
  return {
    totalUsers: numberValue(row.totalUsers),
    newUsers30Days: numberValue(row.newUsers30Days),
    activeMemberships: numberValue(row.activeMemberships),
    canceledMemberships: numberValue(row.canceledMemberships),
    pastDueMemberships: numberValue(row.pastDueMemberships),
    expiredMemberships: numberValue(row.expiredMemberships),
    freeUsers: numberValue(row.freeUsers),
    plusUsers: numberValue(row.plusUsers),
    proUsers: numberValue(row.proUsers),
    eliteUsers: numberValue(row.eliteUsers),
    successfulTransactions: numberValue(row.successfulTransactions),
    recognizedRevenueCents: numberValue(row.recognizedRevenueCents),
    aiRequestsThisMonth: numberValue(row.aiRequestsThisMonth),
    activeForecastCacheEntries: numberValue(row.activeForecastCacheEntries),
    watchlistEntries: numberValue(row.watchlistEntries),
    portfolioHoldings: numberValue(row.portfolioHoldings),
    activeAlerts: numberValue(row.activeAlerts),
    aiForecastsGenerated: numberValue(row.aiForecastsGenerated),
    openAIForecasts: numberValue(row.openAIForecasts),
    anthropicForecasts: numberValue(row.anthropicForecasts),
  };
});

export const getAdminUsers = cache(async (): Promise<AdminUserRow[]> => {
  const { db } = await requireLiveAdmin();
  const result = await db.rpc("admin_users");
  if (result.error) throw liveAdminError();
  return (result.data ?? []).map((row: Record<string, unknown>) => ({
    userId: String(row.user_id),
    email: String(row.email ?? ""),
    displayName: String(row.display_name ?? ""),
    createdAt: String(row.created_at),
    plan: normalizePlan(row.plan),
    membershipStatus: String(row.membership_status ?? "active"),
    watchlistItems: numberValue(row.watchlist_items),
    holdings: numberValue(row.holdings),
    alerts: numberValue(row.alerts),
    aiRequests: numberValue(row.ai_requests),
  }));
});

export const getAdminMemberships = cache(
  async (): Promise<AdminMembershipRow[]> => {
    const { db } = await requireLiveAdmin();
    const result = await db.rpc("admin_memberships");
    if (result.error) throw liveAdminError();
    return (result.data ?? []).map((row: Record<string, unknown>) => ({
      userId: String(row.user_id),
      email: String(row.email ?? ""),
      plan: normalizePlan(row.plan),
      status: String(row.status),
      startedAt: String(row.started_at),
      currentPeriodEnd: row.current_period_end
        ? String(row.current_period_end)
        : null,
    }));
  },
);
export const getAdminTransactions = cache(
  async (): Promise<AdminTransactionRow[]> => {
    const { db } = await requireLiveAdmin();
    const result = await db.rpc("admin_membership_transactions");
    if (result.error) throw liveAdminError();
    return (result.data ?? []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      userId: String(row.user_id),
      email: String(row.email ?? ""),
      plan: normalizePlan(row.plan),
      amountCents: numberValue(row.amount_cents),
      currency: String(row.currency ?? "USD"),
      status: String(row.status),
      provider: String(row.provider),
      createdAt: String(row.created_at),
    }));
  },
);

export const getAdminAIStatus = cache(async (): Promise<AdminAIStatusData> => {
  const { db } = await requireLiveAdmin();
  const result = await db.rpc("admin_ai_status");
  if (result.error || !result.data) throw liveAdminError();
  const row = result.data as Record<string, unknown>;
  return {
    requestsThisMonth: numberValue(row.requestsThisMonth),
    openAIRequestsThisMonth: numberValue(row.openAIRequestsThisMonth),
    anthropicRequestsThisMonth: numberValue(row.anthropicRequestsThisMonth),
    usersWithUsageThisMonth: numberValue(row.usersWithUsageThisMonth),
    cachedForecasts: numberValue(row.cachedForecasts),
    activeCachedForecasts: numberValue(row.activeCachedForecasts),
    openAICacheEntries: numberValue(row.openAICacheEntries),
    anthropicCacheEntries: numberValue(row.anthropicCacheEntries),
    openAIConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    anthropicConfigured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    openAIModel: process.env.OPENAI_FORECAST_MODEL?.trim() || "gpt-5.6-luna",
    anthropicModel:
      process.env.ANTHROPIC_FORECAST_MODEL?.trim() || "claude-sonnet-5",
  };
});

export const getAdminAnalytics = cache(
  async (): Promise<AdminAnalyticsData> => {
    const { db } = await requireLiveAdmin();
    const result = await db.rpc("admin_analytics");
    if (result.error || !result.data) throw liveAdminError();
    const row = result.data as Record<string, unknown>;
    return {
      usersLast30Days: numberValue(row.usersLast30Days),
      watchlistItems: numberValue(row.watchlistItems),
      portfolioHoldings: numberValue(row.portfolioHoldings),
      activeAlerts: numberValue(row.activeAlerts),
      triggeredAlerts: numberValue(row.triggeredAlerts),
    };
  },
);
