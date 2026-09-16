export const marketCategories = [
  {
    title: "U.S. Stocks",
    description: "NASDAQ and NYSE listed companies",
    href: "/research/AAPL",
    action: "Explore AAPL",
    assetClass: "equity" as const,
  },
  {
    title: "ETFs",
    description: "U.S.-listed funds and broad-market exposure",
    href: "/research/SPY%3ANYSE",
    action: "Explore SPY",
    assetClass: "etf" as const,
  },
  {
    title: "Forex",
    description: "Major currency pairs",
    href: "/research/EUR%2FUSD",
    action: "Explore EUR/USD",
    assetClass: "forex" as const,
  },
  {
    title: "Crypto",
    description: "Provider-supported digital assets",
    href: "/research",
    action: "Search crypto",
    assetClass: "crypto" as const,
  },
  {
    title: "Commodities",
    description: "Provider-supported spot instruments",
    href: "/research",
    action: "Search commodities",
    assetClass: "commodity" as const,
  },
  {
    title: "Futures",
    description:
      "Futures research is coming soon when a legitimate data provider is connected.",
    action: "No contract data displayed",
    assetClass: "future" as const,
    comingSoon: true,
  },
] as const;
