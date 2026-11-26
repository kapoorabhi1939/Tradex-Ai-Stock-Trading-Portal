import type { Reasoner, Usage } from "./contracts";

export const emptyUsage = (): Usage => ({
  calls: 0,
  inputTokens: 0,
  outputTokens: 0,
  estimatedUsd: 0,
});

export const mockReasoner: Reasoner = {
  name: "mock",
  async select(stage, _symbol, evidence) {
    const priority =
      stage === "technical"
        ? ["momentum", "sma", "ema"]
        : stage === "risk"
          ? ["synthetic", "whipsaw", "context"]
          : [];
    const rank = (id: string) => {
      const position = priority.indexOf(id);
      return position < 0 ? priority.length : position;
    };
    const ranked = [...evidence].sort((a, b) => rank(a.id) - rank(b.id));
    return { evidenceIds: ranked.slice(0, 3).map((item) => item.id) };
  },
  usage: emptyUsage,
};
