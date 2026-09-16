import type { PlanName } from "./membership/types";

export type { PlanName } from "./membership/types";

export const plans = [
  {
    key: "free" as const,
    name: "Free" as PlanName,
    price: "$0",
    period: "/ month",
    audience: "For investors building a clearer market routine.",
    features: [
      "Live U.S. equity quotes",
      "2 AI comparison forecasts each month",
      "Watchlist and portfolio tracking",
      "Tradex Forecast",
      "Up to 5 active alerts",
    ],
  },
  {
    key: "plus" as const,
    name: "Plus" as PlanName,
    price: "$9.99",
    period: "/ month",
    audience: "For active investors who want broader context.",
    features: [
      "Everything in Free",
      "10 AI comparison forecasts each month",
      "ETF and index research",
      "Up to 20 active alerts",
      "Tradex Insights",
    ],
    recommended: true,
  },
  {
    key: "pro" as const,
    name: "Pro" as PlanName,
    price: "$19.99",
    period: "/ month",
    audience: "For power users who need deeper intelligence.",
    features: [
      "Everything in Plus",
      "40 AI comparison forecasts each month",
      "Forex, crypto and commodity research",
      "Advanced portfolio analytics",
      "Up to 100 active alerts",
    ],
  },
  {
    key: "elite" as const,
    name: "Elite" as PlanName,
    price: "$39.99",
    period: "/ month",
    audience: "For research-heavy investors comparing every signal.",
    features: [
      "Everything in Pro",
      "100 AI comparison forecasts each month",
      "Highest alert allowance",
      "Priority provider capacity",
      "Options and futures when real data is connected",
    ],
  },
] as const;
