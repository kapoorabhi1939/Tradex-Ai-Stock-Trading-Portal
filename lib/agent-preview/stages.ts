import type { Symbol } from "../algo-preview/types";
import { ema } from "../algo-preview/strategy";
import { buildTechnicalSnapshot } from "../technical-analysis";
import {
  numeric,
  validSource,
  validateEvidence,
  validateSelection,
  type Candidate,
  type Evidence,
  type LabInput,
  type Reasoner,
  type Reasoning,
  type Report,
  type Research,
  type ResearchSource,
  type Risk,
  type Scan,
  type Series,
  type Technical,
} from "./contracts";
import { INSTRUMENTS, isLiveSymbol } from "./universe";

export function analysisWindow(series: Series) {
  if (series.explorationCutoff)
    return series.bars.filter((bar) => bar.date <= series.explorationCutoff!);
  // Freeze the evidence set before the holdout starts. Keep 60 bars on shorter series.
  return series.bars.slice(
    0,
    Math.max(60, Math.floor(series.bars.length * 0.7)),
  );
}

function snapshot(series: Series) {
  const bars = analysisWindow(series);
  const bar = bars.at(-1)!;
  return buildTechnicalSnapshot(
    {
      symbol: series.symbol,
      name: isLiveSymbol(series.symbol)
        ? INSTRUMENTS[series.symbol][0]
        : series.symbol,
      exchange: isLiveSymbol(series.symbol)
        ? INSTRUMENTS[series.symbol][3]
        : "NASDAQ",
      currency: "USD",
      country: "United States",
      type: "Equity",
      marketOpen: null,
      timestamp: bar.date,
      price: bar.close,
      previousClose: bars.at(-2)!.close,
      change: null,
      percentChange: null,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      volume: bar.volume,
    },
    bars,
  );
}

const round = (n: number) => Number(n.toFixed(4));
export const scanMethodology =
  "First 70% of each daily series (minimum 60 bars). Screen on 20-bar momentum and 20-bar annualized volatility. Score = momentum % + 0.5 × (SMA20 vs SMA60 gap %) − 0.10 × volatility % + 2 × (relative volume − 1, capped to ±1). Missing volume adds zero. Sort by score, then ticker.";

export function scanMarket(
  series: Series[],
  input: Pick<LabInput, "minimumMomentum" | "maximumVolatility">,
  unavailable: Scan["excluded"],
): Scan {
  const candidates: Candidate[] = [];
  const excluded = [...unavailable];
  for (const item of series) {
    const m = snapshot(item);
    const {
      momentum20: momentum,
      historicalVolatility: volatility,
      sma20VsSma60: maGap,
      relativeVolume,
    } = m;
    if (
      momentum === null ||
      volatility === null ||
      maGap === null ||
      ![momentum, volatility, maGap].every(Number.isFinite) ||
      (relativeVolume !== null && !Number.isFinite(relativeVolume))
    ) {
      excluded.push({
        symbol: item.symbol,
        reason: "Required measurements unavailable.",
      });
      continue;
    }
    if (
      momentum < input.minimumMomentum ||
      volatility > input.maximumVolatility
    ) {
      excluded.push({
        symbol: item.symbol,
        reason: "Outside momentum or volatility limits.",
      });
      continue;
    }
    const volumeBoost =
      relativeVolume === null
        ? 0
        : 2 * Math.max(-1, Math.min(1, relativeVolume - 1));
    candidates.push({
      symbol: item.symbol,
      momentum,
      volatility,
      maGap,
      relativeVolume,
      score: round(momentum + 0.5 * maGap - 0.1 * volatility + volumeBoost),
    });
  }
  candidates.sort(
    (a, b) => b.score - a.score || a.symbol.localeCompare(b.symbol),
  );
  return { candidates, excluded, methodology: scanMethodology };
}

async function reasoning(
  provider: Reasoner | null,
  stage: "technical" | "research" | "risk",
  symbol: string,
  evidence: Evidence[],
  signal: AbortSignal,
): Promise<Reasoning> {
  if (!provider)
    return {
      status: "unavailable",
      evidenceIds: [],
      detail: "See live agent findings.",
    };
  if (!evidence.length)
    return {
      status: "unavailable",
      evidenceIds: [],
      detail: "No eligible evidence.",
    };
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(4_000)]);
  try {
    const result = await abortable(
      () => provider.select(stage, symbol as Symbol, evidence, deadline),
      deadline,
    );
    return {
      status: provider.name,
      evidenceIds: validateSelection(result, evidence),
    };
  } catch {
    signal.throwIfAborted();
    return {
      status: "unavailable",
      evidenceIds: [],
      detail:
        "Reasoner unavailable or returned invalid evidence. Verified measurements remain visible.",
    };
  }
}

export async function abortable<T>(
  work: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  signal.throwIfAborted();
  let abort: () => void;
  const stopped = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
  });
  try {
    return await Promise.race([stopped, work()]);
  } finally {
    signal.removeEventListener("abort", abort!);
  }
}

export async function analyzeTechnical(
  series: Series,
  model: Reasoner | null,
  signal: AbortSignal,
): Promise<Technical> {
  const m = snapshot(series);
  const closes = analysisWindow(series).map((b) => b.close);
  const ema20 = ema(closes, 20).at(-1) ?? null;
  const ema50 = ema(closes, 50).at(-1) ?? null;
  const measurements = {
    close: m.currentPrice,
    momentum20: m.momentum20,
    sma20: m.sma20,
    sma50: m.sma50,
    sma60: m.sma60,
    ema20,
    ema50,
    rsi14: m.rsi14,
    atr14: m.atr14,
    annualizedVolatility: m.historicalVolatility,
    relativeVolume: m.relativeVolume,
    support: m.support,
    resistance: m.resistance,
  };
  const bullish: Evidence[] = [],
    bearish: Evidence[] = [],
    observations: Evidence[] = [];
  const evidence = (id: string, text: string): Evidence => ({
    id,
    text,
    sourceId: series.source.id,
  });
  for (const [id, label, short, long] of [
    ["sma", "SMA", m.sma20, m.sma50],
    ["ema", "EMA", ema20, ema50],
  ] as const) {
    if (short === null || long === null) continue;
    const group =
      short > long ? bullish : short < long ? bearish : observations;
    group.push(
      evidence(
        id,
        `${label}20 (${short.toFixed(2)}) is ${short > long ? "above" : short < long ? "below" : "equal to"} ${label}50 (${long.toFixed(2)}).`,
      ),
    );
  }
  if (m.momentum20 !== null) {
    const group =
      m.momentum20 > 0 ? bullish : m.momentum20 < 0 ? bearish : observations;
    group.push(
      evidence(
        "momentum",
        `20-bar close-to-close return: ${m.momentum20.toFixed(2)}%.`,
      ),
    );
  }
  if (m.rsi14 !== null)
    observations.push(
      evidence(
        "rsi",
        `RSI(14) is ${m.rsi14.toFixed(1)}${m.rsi14 >= 70 ? "; an elevated reading can precede a reversal" : m.rsi14 <= 30 ? "; a depressed reading can persist in a downtrend" : ""}.`,
      ),
    );
  if (m.support !== null)
    observations.push(
      evidence(
        "support",
        `A close below estimated support (${m.support.toFixed(2)}) would weaken an upside thesis.`,
      ),
    );
  if (m.resistance !== null)
    observations.push(
      evidence(
        "resistance",
        `A close above estimated resistance (${m.resistance.toFixed(2)}) would weaken a downside thesis.`,
      ),
    );
  const rows = validateEvidence(
    [...bullish, ...bearish, ...observations],
    [series.source],
  );
  if (
    Object.values(measurements).some((n) => n !== null && !Number.isFinite(n))
  )
    throw Error("Invalid technical measurements.");
  return {
    symbol: series.symbol,
    trend: m.trend,
    measurements,
    bullish,
    bearish,
    observations,
    missing: Object.entries(measurements)
      .filter(([, value]) => value === null)
      .map(([key]) => key),
    explanation: await reasoning(
      model,
      "technical",
      series.symbol,
      rows,
      signal,
    ),
  };
}

export async function analyzeResearch(
  series: Series,
  provider: ResearchSource,
  model: Reasoner | null,
  signal: AbortSignal,
): Promise<{
  output: Research;
  sources: Report["sources"];
  sourceFailed: boolean;
}> {
  const cutoff = analysisWindow(series).at(-1)!.date;
  const localDeadline = AbortSignal.any([signal, AbortSignal.timeout(2_000)]);
  let sourceFailed = false;
  const rows = await abortable(
    () => provider.lookup(series.symbol as Symbol, cutoff, localDeadline),
    localDeadline,
  )
    .then((items) => {
      if (
        !Array.isArray(items) ||
        items.length > 6 ||
        items.some(
          (fact) =>
            !fact ||
            !validSource(fact.source) ||
            !["earnings", "filing", "fundamentals", "news", "web"].includes(
              fact.source.kind,
            ) ||
            !fact.source.url ||
            fact.source.date > cutoff ||
            typeof fact.text !== "string" ||
            !fact.text.trim() ||
            fact.text.length > 300,
        )
      )
        throw Error("Invalid or forward-dated research evidence.");
      if (
        new Set(items.map(({ source }) => source.id)).size !== items.length ||
        items.some(({ source }) => source.id === series.source.id)
      )
        throw Error("Duplicate research sources.");
      return items;
    })
    .catch(() => {
      signal.throwIfAborted();
      sourceFailed = true;
      return [];
    });
  const sources = rows.map((row) => row.source);
  const facts = validateEvidence(
    rows.map((row) => ({
      id: row.source.id,
      sourceId: row.source.id,
      text: row.text,
    })),
    sources,
  );
  return {
    sources,
    sourceFailed,
    output: {
      symbol: series.symbol,
      status: facts.length ? "sourced" : "unavailable",
      facts,
      missing: [
        facts.length
          ? "Current fundamentals unavailable. Disclosures are archived."
          : "No vetted earnings or company evidence before the cutoff.",
        "Fresh news and filings unavailable.",
      ],
      summary: await reasoning(model, "research", series.symbol, facts, signal),
    },
  };
}

export async function assessRisk(
  series: Series,
  candidate: Candidate,
  research: Research,
  model: Reasoner | null,
  signal: AbortSignal,
): Promise<Risk> {
  let peak = 0,
    drawdown = 0;
  for (const bar of analysisWindow(series)) {
    peak = Math.max(peak, bar.close);
    drawdown = Math.max(drawdown, (1 - bar.close / peak) * 100);
  }
  const blocked = series.stale || candidate.volatility > 65 || drawdown > 45;
  const rules = [
    series.stale
      ? "Hard stop: provider data is stale."
      : "No provider stale flag.",
    candidate.volatility > 65
      ? "Hard stop: annualized volatility exceeds 65%."
      : "Annualized volatility at or below 65%.",
    drawdown > 45
      ? "Hard stop: drawdown exceeds 45%."
      : "Observed drawdown at or below 45%.",
  ];
  const concerns = validateEvidence(
    [
      {
        id: "whipsaw",
        sourceId: series.source.id,
        text: "Moving-average crossovers can repeatedly reverse in a sideways market. Fees and slippage reduce simulated returns.",
      },
      {
        id: "concentration",
        sourceId: series.source.id,
        text: "A single-symbol test concentrates risk. It excludes cross-asset diversification, liquidity constraints and execution gaps beyond modeled slippage.",
      },
      {
        id: "context",
        sourceId: series.source.id,
        text:
          research.status === "sourced"
            ? "Archived company disclosures leave current catalyst risk unmeasured."
            : "Missing company evidence limits any conclusion about catalysts or valuation.",
      },
      ...(series.source.kind === "synthetic"
        ? [
            {
              id: "synthetic",
              sourceId: series.source.id,
              text: "Price paths are generated. Drawdown and volatility describe a fixture, and cannot estimate future live losses.",
            },
          ]
        : []),
    ],
    [series.source],
  );
  if (!numeric(drawdown, 0, 100) || !numeric(candidate.volatility, 0, 100_000))
    throw Error("Invalid risk measurements.");
  return {
    symbol: series.symbol,
    volatility: candidate.volatility,
    drawdown,
    stale: series.stale,
    blocked,
    rules,
    concerns,
    assessment: await reasoning(model, "risk", series.symbol, concerns, signal),
  };
}

export function coordinate(
  candidate: Candidate,
  series: Series,
  technical: Technical,
  research: Research,
  risk: Risk,
  sources: Report["sources"],
): Report {
  if (
    [series.symbol, technical.symbol, research.symbol, risk.symbol].some(
      (symbol) => symbol !== candidate.symbol,
    )
  )
    throw Error("Evidence symbol mismatch.");
  const disagreements: string[] = [];
  if (technical.bullish.length && technical.bearish.length)
    disagreements.push(
      "Bullish and bearish technical measurements point in different directions.",
    );
  if (technical.trend !== "bullish")
    disagreements.push(
      `The scanner ranked relative evidence; the technical analyst classified this trend as ${technical.trend}.`,
    );
  if (risk.blocked)
    disagreements.push(
      "Risk rules block the backtest handoff despite the scanner match.",
    );
  if (research.status === "unavailable")
    disagreements.push(
      "The technical screen has no eligible company disclosure to cross-check.",
    );
  return {
    candidate,
    technical,
    research,
    risk,
    series,
    sources: [series.source, ...sources],
    summary: `${candidate.symbol} passed the selected screen with a score of ${candidate.score.toFixed(2)} and ${candidate.momentum.toFixed(2)}% 20-bar momentum. The technical trend is ${technical.trend}. ${risk.blocked ? "Risk rules block the strategy handoff." : "SMA and EMA crossovers are available for simulated testing."}`,
    disagreements,
    missing: [...technical.missing, ...research.missing],
    strategies: risk.blocked
      ? []
      : [
          { strategy: "sma", shortPeriod: 10, longPeriod: 30 },
          { strategy: "ema", shortPeriod: 12, longPeriod: 26 },
        ],
  };
}
