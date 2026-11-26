"use client";
import { useState, type FormEvent } from "react";
import { EquityChart } from "@/components/algo-preview/charts";
import { DEFAULT_CONFIG, type Config } from "@/lib/algo-preview/types";
import { runLabBacktest } from "@/lib/agent-preview/backtest";
import type { Report } from "@/lib/agent-preview/contracts";
import s from "./lab.module.css";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const fields = [
  ["shortPeriod", "Short period", 2, 100, 1],
  ["longPeriod", "Long period", 3, 150, 1],
  ["capital", "Capital (USD)", 100, 10_000_000, 0.01],
  ["sizePercent", "Cash allocation (%)", 1, 100, 1],
  ["fee", "Fee per fill (USD)", 0, 1000, 0.01],
  ["slippageBps", "Slippage (bps)", 0, 100, 1],
] as const;

export default function BacktestPanel({
  report,
  fixedConfig,
}: {
  report: Report;
  fixedConfig?: Config;
}) {
  const [config, setConfig] = useState<Config>({
    ...DEFAULT_CONFIG,
    symbol: report.candidate.symbol,
  });
  const [window, setWindow] = useState<"explore" | "holdout">("explore");
  const [result, setResult] = useState<ReturnType<
    typeof runLabBacktest
  > | null>(null);
  const [error, setError] = useState("");
  const [exploredConfig, setExploredConfig] = useState<Config | null>(null);
  const locked = window === "holdout" || !!fixedConfig;
  const settings =
    fixedConfig ?? (locked && exploredConfig ? exploredConfig : config);
  const holdoutAvailable =
    report.series.bars.length -
      Math.max(60, Math.floor(report.series.bars.length * 0.7)) >=
    20;

  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    try {
      setResult(runLabBacktest(report, settings, window));
      if (window === "explore") setExploredConfig({ ...settings });
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to run the backtest.",
      );
    }
  }

  if (report.risk.blocked)
    return (
      <section className={s.panel}>
        <h2>Strategy backtest</h2>
        <p>Risk rules blocked this handoff. Review the risk assessment.</p>
      </section>
    );
  return (
    <section className={s.panel} aria-labelledby="lab-backtest">
      <h2 id="lab-backtest">Strategy backtest</h2>
      <p>
        {report.series.source.kind === "synthetic"
          ? "Synthetic OHLCV"
          : "Historical daily OHLCV"}{" "}
        · {report.candidate.symbol} · Simulated execution
      </p>
      <form onSubmit={submit}>
        <div className={s.actions}>
          {report.strategies.map((template) => (
            <button
              key={template.strategy}
              className={s.quiet}
              type="button"
              disabled={locked}
              onClick={() => {
                setConfig({ ...config, ...template });
                setResult(null);
              }}
            >
              {template.strategy.toUpperCase()} {template.shortPeriod}/
              {template.longPeriod}
            </button>
          ))}
        </div>
        <div className={s.controls}>
          <label>
            Window
            <select
              value={window}
              onChange={(event) => {
                setWindow(
                  event.target.value === "holdout" ? "holdout" : "explore",
                );
                setResult(null);
                setError("");
              }}
            >
              <option value="explore">Exploration · early bars</option>
              <option
                value="holdout"
                disabled={!exploredConfig || !holdoutAvailable}
              >
                Chronological holdout
              </option>
            </select>
          </label>
          <label>
            Strategy
            <select
              value={settings.strategy}
              disabled={locked}
              onChange={(event) => {
                setConfig({
                  ...config,
                  strategy: event.target.value === "ema" ? "ema" : "sma",
                });
                setResult(null);
              }}
            >
              <option value="sma">SMA crossover</option>
              <option value="ema">EMA crossover</option>
            </select>
          </label>
          {fields.map(([key, label, min, max, step]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={min}
                max={max}
                step={step}
                required
                disabled={locked}
                value={Number.isNaN(settings[key]) ? "" : settings[key]}
                onChange={(event) => {
                  setConfig({ ...config, [key]: event.target.valueAsNumber });
                  setResult(null);
                }}
              />
            </label>
          ))}
        </div>
        <div className={s.actions}>
          <button className={s.primary} type="submit">
            Run backtest
          </button>
        </div>
        <p>
          {locked
            ? "Uses the last exploration settings and fresh virtual capital. Prior bars warm up indicators only."
            : holdoutAvailable
              ? "Run exploration first to unlock the later window with the same settings. Repeated tuning on holdout results reduces its value."
              : "There are too few later bars for a holdout test."}
        </p>
      </form>
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className={s.testOutput} aria-label="Backtest results">
          <p>
            {result.window === "holdout"
              ? "Chronological holdout"
              : "In-sample exploration"}{" "}
            · {result.start} to {result.end} · Orders fill at the following
            open.
          </p>
          <dl className={s.metrics}>
            <div>
              <dt>Ending equity</dt>
              <dd>{usd.format(result.account.equity)}</dd>
            </div>
            <div>
              <dt>Return</dt>
              <dd>{result.account.returnPercent.toFixed(2)}%</dd>
            </div>
            <div>
              <dt>Max drawdown</dt>
              <dd>{result.stats.maxDrawdown.toFixed(2)}%</dd>
            </div>
            <div>
              <dt>Closed trades</dt>
              <dd>{result.stats.completed}</dd>
            </div>
            <div>
              <dt>Total fees</dt>
              <dd>{usd.format(result.run.fees)}</dd>
            </div>
            <div>
              <dt>Open shares</dt>
              <dd>{result.run.quantity}</dd>
            </div>
          </dl>
          <EquityChart points={result.run.equity} />
          <details>
            <summary>
              Simulated order history ({result.run.orders.length})
            </summary>
            {result.run.orders.length ? (
              <div className={s.tableWrap}>
                <table aria-label="Simulated order history">
                  <thead>
                    <tr>
                      <th>Signal date</th>
                      <th>Fill date</th>
                      <th>Side</th>
                      <th>Shares</th>
                      <th>Fill</th>
                      <th>Fee</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.run.orders.map((order) => (
                      <tr key={order.id}>
                        <td>{order.signalTime}</td>
                        <td>{order.time ?? "—"}</td>
                        <td>{order.side}</td>
                        <td>{order.quantity}</td>
                        <td>
                          {order.price === undefined
                            ? "—"
                            : usd.format(order.price)}
                        </td>
                        <td>{usd.format(order.fee)}</td>
                        <td>{order.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>These settings produced no orders.</p>
            )}
          </details>
        </div>
      )}
    </section>
  );
}
