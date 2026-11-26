import { syntheticCandles, SYMBOLS } from "../algo-preview/data";
import type { Symbol } from "../algo-preview/types";
import type { MarketSource, ResearchFact, ResearchSource } from "./contracts";

export const COMPANIES = Object.fromEntries(
  Object.entries(SYMBOLS).map(([symbol, entry]) => [symbol, entry.name]),
) as Record<Symbol, string>;

const sampleLength = { AAPL: 320, TSLA: 300, NVDA: 210 } as const;

export const fixtureMarket: MarketSource = {
  async history(symbol) {
    const bars = syntheticCandles(symbol)
      .slice(0, sampleLength[symbol])
      .map(({ time, ...bar }) => ({
        ...bar,
        date: time,
      }));
    return {
      symbol,
      bars,
      stale: false,
      retrievedAt: null,
      source: {
        id: "synthetic-" + symbol.toLowerCase(),
        title: "TradeX synthetic OHLCV",
        kind: "synthetic",
        date: bars.at(-1)!.date,
      },
    };
  },
};

const archive: Record<Symbol, ResearchFact> = {
  AAPL: {
    source: {
      id: "apple-fy25-q4",
      title: "Apple Newsroom · FY2025 Q4",
      kind: "earnings",
      date: "2025-10-30",
      url: "https://www.apple.com/newsroom/2025/10/apple-reports-fourth-quarter-results/",
    },
    text: "Apple reported $102.5 billion in revenue for fiscal Q4 2025, up 8% year over year.",
  },
  NVDA: {
    source: {
      id: "nvidia-fy26-q2",
      title: "NVIDIA Newsroom · FY2026 Q2",
      kind: "earnings",
      date: "2025-08-27",
      url: "https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-second-quarter-fiscal-2026",
    },
    text: "NVIDIA reported $46.7 billion in fiscal Q2 2026 revenue, up 56% year over year.",
  },
  TSLA: {
    source: {
      id: "tesla-fy25-q3",
      title: "Tesla Investor Relations · Q3 2025",
      kind: "earnings",
      date: "2025-10-22",
      url: "https://ir.tesla.com/press-release/tesla-releases-third-quarter-2025-financial-results",
    },
    text: "Tesla published its Q3 2025 results and scheduled an investor Q&A for October 22, 2025.",
  },
};
export const archivedResearch: ResearchSource = {
  async lookup(symbol, asOf) {
    const fact = archive[symbol];
    return fact.source.date <= asOf ? [fact] : [];
  },
};
