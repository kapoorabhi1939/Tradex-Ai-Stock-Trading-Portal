export interface PromptHistory {
  shownAt: number[];
}
const day = 24 * 60 * 60 * 1000;
export function mayShowUpgrade(
  plan: string,
  history: PromptHistory,
  now: number,
) {
  if (plan !== "free") return false;
  const recent = history.shownAt.filter(
    (t) => Number.isFinite(t) && t > now - 7 * day,
  );
  return recent.length < 3 && recent.every((t) => now - t >= day);
}
export function recordUpgrade(
  history: PromptHistory,
  now: number,
): PromptHistory {
  return {
    shownAt: [...history.shownAt.filter((t) => t > now - 7 * day), now],
  };
}
