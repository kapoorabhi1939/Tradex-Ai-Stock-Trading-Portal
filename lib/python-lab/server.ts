import "server-only";
import { validInternalPreview } from "../internal-testing";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { syntheticCandles } from "../algo-preview/data";
import type { Candle, Symbol as FixtureSymbol } from "../algo-preview/types";
import { cachedResearchSeries } from "../market-data/twelve-data";
import { normalizeHistory } from "../market-data/normalizers";
import { record } from "../agent-preview/contracts";
import { INDEXES, type IndexId } from "../index-forecast/contracts";
import { verifiedProxy } from "../index-forecast/normalize";
import { sessionOn } from "../index-forecast/calendar";
import type { PythonInput } from "./contracts";
import { runPython } from "./runner";

export async function executeBacktest(
  input: PythonInput,
  signal: AbortSignal,
  userId?: string,
) {
  if (validInternalPreview() && input.source !== "fixture")
    throw Error(
      "Only synthetic datasets are approved for hosted Python testing.",
    );
  const { config } = input;
  let candles: Candle[];
  let description: string;
  let retrievedAt: string | null = null;
  if (input.source === "fixture") {
    if (!["AAPL", "TSLA", "NVDA"].includes(config.symbol))
      throw Error("Synthetic fixtures are available for AAPL, TSLA and NVDA.");
    candles = syntheticCandles(config.symbol as FixtureSymbol);
    description = "Deterministic synthetic demonstration data";
  } else {
    let raw: unknown;
    if (input.source === "saved") {
      if (
        process.env.NODE_ENV !== "development" ||
        process.env.VERCEL ||
        process.env.NETLIFY
      )
        throw Error("Saved local price snapshots are unavailable here.");
      const probe = JSON.parse(
        await readFile(
          path.resolve(".cache/tradex-index-probe/approval-20261119.json"),
          "utf8",
        ),
      );
      const row = probe.requests.find(
        (entry: { params: { symbol: string; interval?: string } }) =>
          entry.params.symbol === config.symbol &&
          entry.params.interval === "1day",
      );
      if (!row?.data)
        throw Error(
          "No saved real daily snapshot exists for this instrument. Select SPY, QQQ or DIA.",
        );
      raw = row.data;
      retrievedAt = row.at;
      description = "Saved Twelve Data historical prices";
    } else {
      const history = await cachedResearchSeries(config.symbol, "1day");
      if (!history.data || history.stale)
        throw Error(history.error ?? "Daily price history is unavailable.");
      raw = history.data;
      retrievedAt = history.fetchedAt;
      description = "Twelve Data historical daily prices";
    }
    const index = (Object.keys(INDEXES) as IndexId[]).find(
      (id) => INDEXES[id].proxy === config.symbol,
    );
    if (index) {
      candles = verifiedProxy(index, raw, "1day").map(
        ({ date, volume, ...bar }) => ({
          ...bar,
          time: date,
          volume: volume ?? 0,
        }),
      );
    } else {
      if (
        !record(raw) ||
        !record(raw.meta) ||
        raw.meta.symbol !== config.symbol ||
        raw.meta.currency !== "USD" ||
        raw.meta.type !== "Common Stock" ||
        raw.meta.interval !== "1day" ||
        !["XNAS", "XNYS", "XNMS", "XNGS"].includes(String(raw.meta.mic_code))
      )
        throw Error("Unexpected instrument identity in the market history.");
      candles = normalizeHistory(raw).map(({ date, volume, ...bar }) => ({
        ...bar,
        time: date,
        volume: volume ?? 0,
      }));
    }
    const now = Date.now();
    candles = candles.filter((bar) => {
      const session = sessionOn(bar.time);
      return session && Date.parse(session.close) <= now;
    });
  }
  candles = candles.filter(
    (bar) => bar.time >= config.start && bar.time <= config.end,
  );
  if (candles.length < 60)
    throw Error(
      "At least 60 historical bars are required in the selected dates.",
    );
  if (config.window === "walk-forward") {
    const warmup = config.strategy === "rsi" ? config.rsiPeriod + 1 : config.longPeriod;
    if (candles.length - Math.max(warmup, 60, Math.floor(candles.length / 2)) < 60)
      throw Error("Walk-forward needs at least 60 test bars after warmup. Extend the dates or shorten the indicator period.");
  }
  const result = await runPython(config, candles, signal, userId);
  return {
    ...result,
    data: {
      source: description,
      retrievedAt,
      lastDate: candles.at(-1)!.time,
      sha256: createHash("sha256").update(JSON.stringify(candles.map(bar => [
        bar.time, bar.open, bar.high, bar.low, bar.close, bar.volume
      ]))).digest("hex"),
    },
  };
}

export async function strategyCode(strategy: string) {
  if (!["sma", "ema", "rsi"].includes(strategy))
    throw Error("Unknown strategy.");
  const code = await readFile(
    path.resolve("python/strategies/signals.py"),
    "utf8",
  );
  const indicators = await readFile(
    path.resolve("python/strategies/indicators.py"),
    "utf8",
  );
  return code + "\n" + indicators;
}
