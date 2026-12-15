"use client";
import { useState } from "react";
import Link from "next/link";
import {
  DEFAULT_PYTHON,
  PYTHON_SYMBOLS,
  type PythonSettings,
  type PythonResult,
  type PythonInput,
} from "@/lib/python-lab/contracts";
import PythonCharts from "./python-charts";
import LabUnlock from "./lab-unlock";
import s from "./tools.module.css";
import { pythonResearchAllowed } from "@/lib/research-entitlements";
import ExecutionHistory from "./execution-history";

const explanations = {
  sma: "Buys after the short simple moving average crosses above the long average. Sells after the reverse crossover.",
  ema: "Uses averages that place more weight on recent closes. Orders follow a confirmed crossover.",
  rsi: "Buys when Wilder RSI recovers above the oversold entry threshold. Sells when it crosses upward through the exit threshold.",
};
const currency = (number: number) =>
  number.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const ratio = (value?: number | null) => value == null ? "Unavailable" : value.toFixed(2);
export default function PythonLab({ preview = false, embedded = false, savedAvailable = false, etfAllowed = true, marketAllowed = true }: { preview?: boolean; embedded?: boolean; savedAvailable?: boolean; etfAllowed?: boolean; marketAllowed?: boolean }) {
  const initialSource = preview || (savedAvailable && etfAllowed) ? "saved" : "fixture";
  const [config, setConfig] = useState<PythonSettings>(() => ({ ...DEFAULT_PYTHON, symbol: initialSource === "fixture" ? "AAPL" : DEFAULT_PYTHON.symbol }));
  const [source, setSource] = useState<PythonInput["source"]>(initialSource);
  const symbols = PYTHON_SYMBOLS.filter(
    symbol => pythonResearchAllowed(etfAllowed ? "plus" : "free", symbol) &&
      (source !== "fixture" || ["AAPL", "TSLA", "NVDA"].includes(symbol)) &&
      (source !== "saved" || ["SPY", "QQQ", "DIA"].includes(symbol)),
  );
  const [result, setResult] = useState<PythonResult | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const set = (key: keyof PythonSettings, value: string | number) =>
    setConfig((prior) => ({ ...prior, [key]: value }));
  const numeric = (
    key: keyof PythonSettings,
    label: string,
    min: number,
    max: number,
    step = "1",
  ) => (
    <label key={key}>
      {label}
      <input
        type="number"
        value={Number.isNaN(config[key]) ? "" : config[key]}
        min={min}
        max={max}
        step={step}
        required
        onChange={(event) => set(key, event.target.valueAsNumber)}
      />
    </label>
  );
  async function run() {
    if (busy) return;
    setBusy(true);
    setMessage("Running the Python strategy…");
    try {
      const response = await fetch(
        preview ? "/api/agent-preview/python" : "/api/python-lab",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-TradeX-Agent-Lab": "1",
          },
          body: JSON.stringify({ config, source }),
        },
      );
      const data = await response.json();
      if (response.status === 401 && preview) setNeedsUnlock(true);
      if (!response.ok)
        throw Error(
          data.error ?? data.message ?? "The backtest could not complete.",
        );
      setResult(data.result);
      setCode(data.code);
      setMessage("Python backtest completed.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "The backtest failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  const Container = embedded ? "section" : "main";
  return (
    <Container id={embedded ? undefined : "main-content"} className={s.tool + (embedded ? " " + s.embedded : "")}>
      <header className={s.header}>
        <div>
          <span className={s.eyebrow}>TRADEX · STRATEGY RESEARCH</span>
          <h1>Python Strategy Lab</h1>
          <p>
            Test a rule, inspect every fill and compare it with holding the same
            instrument.
          </p>
        </div>
        <span className={s.badge}>Python · Pandas + NumPy</span>
        {embedded && <nav className={s.workspaceLinks} aria-label="Strategy tools"><Link href="/strategies/algo">Algorithmic Trading Simulator</Link><Link href="/research/indices">Index Forecast</Link><Link href="/research/agents">AI Research Agents</Link></nav>}
      </header>
      <div className={s.layout}>
        <aside className={s.panel}>
          <h2>Strategy settings</h2>
          {needsUnlock && (
            <LabUnlock
              onReady={() => {
                setNeedsUnlock(false);
                setMessage("Local tools unlocked. Run the backtest.");
              }}
            />
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run();
            }}
          >
            <fieldset className={s.controls} disabled={busy}>
              <label>
                Strategy
                <select
                  value={config.strategy}
                  onChange={(event) => set("strategy", event.target.value)}
                >
                  <option value="sma">SMA crossover</option>
                  <option value="ema">EMA crossover</option>
                  <option value="rsi">RSI mean reversion</option>
                </select>
              </label>
              <p>{explanations[config.strategy]}</p>
              {!etfAllowed && <p>Free includes equity research and synthetic stock backtests. ETF history requires <Link href="/plans">Plus or above</Link>.</p>}
              <label>
                Instrument
                <select
                  value={config.symbol}
                  onChange={(event) => set("symbol", event.target.value)}
                >
                  {symbols.map((symbol) => (
                    <option key={symbol}>{symbol}</option>
                  ))}
                </select>
              </label>
              <label>
                Price data
                <select
                  value={source}
                  onChange={(event) => {
                    const next = event.target.value as PythonInput["source"];
                    setSource(next);
                    if (next === "fixture") set("symbol", "AAPL");
                    if (next === "saved") set("symbol", "SPY");
                  }}
                >
                  {marketAllowed && <option value="live">
                    Twelve Data daily history · uses credits
                  </option>}
                  {(preview || (savedAvailable && etfAllowed)) && (
                    <option value="saved">
                      Saved real ETF history · local demonstration
                    </option>
                  )}
                  <option value="fixture">
                    Synthetic AAPL / TSLA / NVDA demonstration
                  </option>
                </select>
              </label>
              <label>
                Start date
                <input
                  type="date"
                  value={config.start}
                  required
                  onChange={(event) => set("start", event.target.value)}
                />
              </label>
              <label>
                End date
                <input
                  type="date"
                  value={config.end}
                  required
                  onChange={(event) => set("end", event.target.value)}
                />
              </label>
              <label>
                Test window
                <select
                  value={config.window}
                  onChange={(event) => set("window", event.target.value)}
                >
                  <option value="full">Full historical test</option>
                  <option value="explore">Exploration · first 70%</option>
                  <option value="holdout">Holdout · last 30%</option>
                  <option value="walk-forward">Walk-forward · three test folds</option>
                </select>
              </label>
              <details>
                <summary>Capital, indicators and execution costs</summary>
                <div className={s.controls}>
                  {numeric(
                    "capital",
                    "Starting capital (USD)",
                    100,
                    10000000,
                    ".01",
                  )}
                  {numeric("sizePercent", "Cash allocation (%)", 1, 100, ".1")}
                  {config.strategy !== "rsi" ? (
                    <>
                      {numeric("shortPeriod", "Short period", 2, 100)}
                      {numeric("longPeriod", "Long period", 3, 150)}
                    </>
                  ) : (
                    <>
                      {numeric("rsiPeriod", "RSI period", 2, 100)}
                      {numeric("rsiEntry", "RSI recovery entry", 5, 45)}
                      {numeric("rsiExit", "RSI exit threshold", 50, 95)}
                    </>
                  )}
                  {numeric("fee", "Commission per fill (USD)", 0, 1000, ".01")}
                  {numeric(
                    "slippageBps",
                    "Adverse slippage (basis points)",
                    0,
                    100,
                    ".1",
                  )}
                </div>
              </details>
              <button className={s.primary}>
                {busy ? "Calculating…" : "Run Backtest"}
              </button>
            </fieldset>
          </form>
          <p role="status">{message}</p>
          {preview && (
            <Link href="/algo-preview">Open the TypeScript Algo Preview</Link>
          )}
        </aside>
        <div className={s.main}>
          {!result ? (
            <section className={`${s.panel} ${s.empty}`}>
              <h2>See the strategy’s full path</h2>
              <p>
                Run a backtest to view the actual Python equity curve, simulated
                orders, costs and historical risk.
              </p>
              <p>
                Signals are calculated at a candle’s close. Orders fill at the
                next candle’s open with adverse slippage.
              </p>
            </section>
          ) : (
            <>
              <section className={s.panel} aria-label="Python backtest result">
                <span className={s.badge}>{result.data?.source}</span>
                <h2>
                  {result.config.symbol} ·{" "}
                  {result.config.strategy.toUpperCase()} · {result.window.kind}
                </h2>
                <p>
                  Calculated by {result.engine} · {result.window.firstTradeDate}{" "}
                  to {result.window.lastDate}
                </p>
                <dl className={s.metrics}>
                  {[
                    [
                      "Final equity",
                      "USD " + currency(result.metrics.finalEquity),
                    ],
                    [
                      "Total return",
                      result.metrics.returnPercent.toFixed(2) + "%",
                    ],
                    [
                      "Maximum drawdown",
                      result.metrics.maxDrawdown.toFixed(2) + "%",
                    ],
                    ["Closed trades", String(result.metrics.closedTrades)],
                    ["Annualized Sharpe", ratio(result.metrics.sharpe)],
                    ["Buy-and-hold Sharpe", ratio(result.metrics.benchmarkSharpe)],
                    [
                      "Win rate",
                      result.metrics.winRate === null
                        ? "Unavailable"
                        : result.metrics.winRate.toFixed(1) + "%",
                    ],
                    [
                      "Buy-and-hold return",
                      result.metrics.buyHoldReturn.toFixed(2) + "%",
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <p>
                  Starting equity USD {currency(result.metrics.startingEquity)}{" "}
                  · {result.metrics.executedOrders} executed orders · USD{" "}
                  {currency(result.metrics.fees)} commission · USD{" "}
                  {currency(result.metrics.slippageCost)} slippage cost
                </p>
                <p className={s.notice}>
                    {result.data?.source.toLowerCase().includes("synthetic")
                    ? "Synthetic demonstration prices. These results do not describe historical market performance."
                    : "Historical simulation. Past strategy performance does not establish future returns."}
                </p>
              </section>
              <PythonCharts result={result} />
              {result.folds && <section className={s.panel} aria-label="Walk-forward test folds">
                <h2>Walk-forward test folds</h2>
                <p>Each fold starts with fresh cash and fixed settings. The main equity curve carries positions across the full test period.</p>
                {result.folds.map((fold, i) => <details key={fold.start}>
                  <summary>Fold {i + 1} · {fold.start} to {fold.end}</summary>
                  <p>Indicator history through {fold.warmupThrough}. Strategy return {fold.metrics.returnPercent.toFixed(2)}%, benchmark {fold.metrics.buyHoldReturn.toFixed(2)}%, drawdown {fold.metrics.maxDrawdown.toFixed(2)}%, Sharpe {ratio(fold.metrics.sharpe)}.</p>
                </details>)}
              </section>}
              <section className={s.panel}>
                <details>
                  <summary>
                    Simulated trade and order history ({result.orders.length})
                  </summary>
                  <div className={s.table}>
                    <table aria-label="Python simulated orders">
                      <thead>
                        <tr>
                          <th>Signal date</th>
                          <th>Fill date</th>
                          <th>Side</th>
                          <th>Status</th>
                          <th>Shares</th>
                          <th>Fill price</th>
                          <th>Fee</th>
                          <th>Realized P&amp;L</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.orders.map((order) => (
                          <tr key={order.id}>
                            <td>{order.signalTime}</td>
                            <td>{order.time ?? "—"}</td>
                            <td>{order.side}</td>
                            <td title={order.reason}>{order.status}</td>
                            <td>{order.quantity}</td>
                            <td>{order.price?.toFixed(4) ?? "—"}</td>
                            <td>{order.fee.toFixed(2)}</td>
                            <td>{order.realizedPnl?.toFixed(2) ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!result.orders.length && (
                    <p>No valid entry or exit occurred during this window.</p>
                  )}
                </details>
                <details>
                  <summary>View Python Strategy</summary>
                  <pre>{code}</pre>
                </details>
                <details>
                  <summary>Assumptions and data provenance</summary>
                  <p>
                    Exploration/holdout boundary · {result.window.splitDate}.
                    Holdout begins flat, with prior bars used only for indicator
                    warmup.
                  </p>
                  <p>
                    Last available daily candle · {result.data?.lastDate}.
                    Retrieved ·{" "}
                    {result.data?.retrievedAt ?? "Deterministic fixture"}
                  </p>
                  <ul>
                    {result.limitations.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </details>
              </section>
            </>
          )}
        </div>
      </div>
      {embedded && <ExecutionHistory tools={["python"]} refreshKey={result} />}
    </Container>
  );
}
