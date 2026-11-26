export const workspaceSections = [
  {
    label: "Markets & portfolio",
    items: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/markets", label: "Markets" },
      { href: "/movers", label: "Top Movers" },
      { href: "/portfolio", label: "Portfolio" },
      { href: "/alerts", label: "Alerts" },
    ],
  },
  {
    label: "Research",
    items: [
      { href: "/research", label: "Stock Research" },
      { href: "/research/agents", label: "AI Research Agents" },
      { href: "/research/scanner", label: "Market Scanner" },
      { href: "/research/indices", label: "Index Forecasting" },
    ],
  },
  {
    label: "Strategy simulation",
    items: [
      { href: "/strategies/algo", label: "Trading Terminal" },
      { href: "/strategies", label: "Python Strategy Lab" },
    ],
  },
  {
    label: "Published research",
    items: [
      { href: "/calls", label: "Daily Calls" },
      { href: "/insights", label: "Market Insights" },
      { href: "/recommendations", label: "Recommended Stocks" },
    ],
  },
  {
    label: "Your account",
    items: [
      { href: "/plans", label: "Plans & Membership" },
      { href: "/support", label: "Help & Support" },
      { href: "/settings", label: "Settings" },
    ],
  },
] as const;

export function activeWorkspaceRoute(pathname: string) {
  return workspaceSections
    .flatMap((section) => [...section.items])
    .filter(
      (item) => pathname === item.href || pathname.startsWith(item.href + "/"),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function accountDestinations(admin: boolean) {
  return [
    { href: "/settings", label: "Account settings" },
    { href: "/plans", label: "Compare plans" },
    ...(admin ? [{ href: "/admin", label: "Admin Console" }] : []),
  ];
}
