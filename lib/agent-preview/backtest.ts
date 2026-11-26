import {
  accountAt,
  backtest,
  performance,
  validateConfig,
} from "../algo-preview/engine";
import type { Config } from "../algo-preview/types";
import type { Report } from "./contracts";
import { analysisWindow } from "./stages";

export function runLabBacktest(
  report: Report,
  config: Config,
  window: "explore" | "holdout",
) {
  if (report.risk.blocked || config.symbol !== report.candidate.symbol)
    throw Error("This candidate cannot be backtested.");
  const split = analysisWindow(report.series).length;
  const bars = report.series.bars;
  if (
    window === "holdout" &&
    (split < config.longPeriod || bars.length - split < 20)
  ) {
    throw Error(
      "Holdout requires a complete warmup and at least 20 later bars.",
    );
  }
  const selected =
    window === "holdout"
      ? bars.slice(split - config.longPeriod)
      : bars.slice(0, split);
  const errors = validateConfig(config, selected.length);
  if (errors.length) throw Error(errors.join(" "));
  const candles = selected.map(({ date, volume, ...bar }) => ({
    ...bar,
    time: date,
    volume: volume ?? 0,
  }));
  const run = backtest(config, candles);
  return {
    run,
    account: accountAt(run, candles.at(-1)!.close),
    stats: performance(run),
    start: candles[config.longPeriod].time,
    end: candles.at(-1)!.time,
    window,
  };
}
