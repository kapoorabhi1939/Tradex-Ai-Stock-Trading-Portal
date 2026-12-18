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
      "U.S. stock quotes where available",
      "2 external model forecasts per month",
      "Watchlist and portfolio tracking",
      "Tradex Forecast",
      "Up to 5 saved alerts",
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
      "10 external model forecasts per month",
      "Supported ETF and index symbols",
      "Up to 20 saved alerts",
      "Premium insights and stock ideas",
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
      "40 external model forecasts per month",
      "Supported currency, crypto and commodity symbols",
      "Up to 100 saved alerts",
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
      "100 external model forecasts per month",
      "Up to 250 saved alerts",
    ],
  },
] as const;
