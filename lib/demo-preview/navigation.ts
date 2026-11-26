export const demoSections = [
  "overview",
  "calls",
  "insights",
  "recommendations",
  "movers",
  "support",
  "research",
  "plans",
  "users",
  "payments",
  "notifications",
] as const;
export type DemoSection = (typeof demoSections)[number];
export type DemoMode = "admin" | "member";
export function demoSection(mode: DemoMode, value: unknown): DemoSection {
  const section = demoSections.includes(value as DemoSection)
    ? (value as DemoSection)
    : "overview";
  return mode === "member" &&
    ["users", "payments", "notifications"].includes(section)
    ? "overview"
    : section;
}
export function demoHref(mode: DemoMode, section: DemoSection = "overview") {
  return "/demo?mode=" + mode + "&section=" + demoSection(mode, section);
}
