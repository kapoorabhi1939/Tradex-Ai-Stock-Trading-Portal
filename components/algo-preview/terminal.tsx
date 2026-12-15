"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import { syntheticCandles, SYMBOLS } from "@/lib/algo-preview/data";
import {
  accountAt,
  advanceRun,
  backtest,
  createRun,
  pauseRun,
  performance,
  startRun,
  validateConfig,
} from "@/lib/algo-preview/engine";
import {
  DEFAULT_CONFIG,
  type Config,
  type Run,
  type Symbol,
} from "@/lib/algo-preview/types";
import { CandleChart, EquityChart } from "./charts";
import s from "./terminal.module.css";
import ExecutionHistory from "../research-tools/execution-history";
const money = (v: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(v);
const percent = (v: number | null) =>
  v === null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
const DATASETS = {
  AAPL: syntheticCandles("AAPL"),
  TSLA: syntheticCandles("TSLA"),
  NVDA: syntheticCandles("NVDA"),
};
type Comparison = {
  config: Config;
  equity: number;
  returnPercent: number;
  drawdown: number;
  trades: number;
};
export default function AlgoTerminal({ embedded = false, savedHistory = false }: { embedded?: boolean; savedHistory?: boolean } = {}) {
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Config>({ ...DEFAULT_CONFIG }),
    [run, setRun] = useState<Run>(() =>
      createRun(DEFAULT_CONFIG, syntheticCandles("AAPL")),
    ),
    [speed, setSpeed] = useState(120),
    [follow, setFollow] = useState(true),
    [fitKey, setFitKey] = useState(0),
    [comparisons, setComparisons] = useState<Comparison[]>([]);
  const candles = DATASETS[run.config.symbol as Symbol],
    visible = useMemo(
      () => candles.slice(0, run.cursor + 1),
      [candles, run.cursor],
    );
  const validation = validateConfig(draft, 320),
    busy = run.status === "Running" || run.status === "Paused",
    account = accountAt(run, candles[run.cursor].close),
    stats = performance(run),
    fills = run.orders.filter((o) => o.status === "filled"),
    current = candles[run.cursor],
    previous = candles[run.cursor - 1],
    change = (current.close / previous.close - 1) * 100;
  useEffect(() => {
    if (run.status !== "Running") return;
    const timer = window.setInterval(
      () => setRun((prev) => advanceRun(prev, candles)),
      speed,
    );
    return () => window.clearInterval(timer);
  }, [run.status, speed, candles]);
  function configure(patch: Partial<Config>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (!validateConfig(next, 320).length) {
      setRun(createRun(next, DATASETS[next.symbol as Symbol]));
      setFitKey((v) => v + 1);
    }
  }
  function reset() {
    const config = validation.length ? run.config : draft;
    setDraft(config);
    setRun(createRun(config, syntheticCandles(config.symbol as Symbol)));
    setFitKey((v) => v + 1);
  }
  function start() {
    if (validation.length) return;
    setRun((prev) =>
      startRun(
        prev.status === "Complete"
          ? createRun(draft, syntheticCandles(draft.symbol as Symbol))
          : prev,
      ),
    );
  }
  function test() {
    if (validation.length || busy) return;
    const result = backtest(draft, syntheticCandles(draft.symbol as Symbol)),
      a = accountAt(
        result,
        syntheticCandles(draft.symbol as Symbol).at(-1)!.close,
      ),
      p = performance(result);
    setRun(result);
    setFitKey((v) => v + 1);
    setComparisons((old) =>
      [
        {
          config: { ...draft },
          equity: a.equity,
          returnPercent: a.returnPercent,
          drawdown: p.maxDrawdown,
          trades: p.completed,
        },
        ...old.filter(
          (v) => JSON.stringify(v.config) !== JSON.stringify(draft),
        ),
      ].slice(0, 5),
    );
  }
  const Container = embedded ? "section" : "main";
  return (
    <Container id={embedded ? undefined : "main-content"} className={s.terminal + (embedded ? " " + s.embedded : "")}>
      <header className={s.header}>
        <Link href={embedded ? "/dashboard" : "/"} className={s.brand}>
          <span className={s.brandIcon}>
            <Activity size={23} />
          </span>
          <span>
            TradeX <b>AI</b>
            <small>ALGORITHMIC TRADING</small>
          </span>
        </Link>
        <Link className={s.secondary} href={embedded ? "/strategies" : "/algo-preview/python"}>
          Python Strategy Lab
        </Link>
        <div className={s.headerBadges}>
          <span>
            <i />
            SYNTHETIC DATA
          </span>
          <span>PAPER ONLY</span>
          <span className={s.local}>{embedded ? "SIMULATION" : "LOCAL PREVIEW"}</span>
        </div>
        <button className={s.secondary} onClick={reset}>
          <RotateCcw size={14} /> Reset run
        </button>
      </header>
      <div className={s.disclosure}>
        <FlaskConical size={16} />
        <p>
          <strong>Simulation lab.</strong> Generated prices, virtual capital,
          simulated orders. No live market feed or broker connection.
        </p>
        <span>
          <ShieldCheck size={14} /> Offline by design
        </span>
      </div>
      <div className={s.hero}>
        <div>
          <p className={s.eyebrow}>BUILD · TEST · REPLAY</p>
          <h1>Your strategy. In motion.</h1>
          <p>
            Explore the mechanics of systematic trading, one closed candle at a
            time.
          </p>
        </div>
        <div
          className={`${s.status} ${run.status === "Running" ? s.running : ""}`}
          role="status"
          aria-live="polite"
        >
          <i />
          {run.status === "Running"
            ? "Bot running"
            : run.status === "Paused"
              ? "Bot paused"
              : run.status === "Complete"
                ? "Replay complete"
                : "Ready to simulate"}
        </div>
      </div>
      <section className={s.metrics} aria-label="Virtual portfolio">
        <Metric
          label="ACCOUNT EQUITY"
          value={money(account.equity)}
          detail={`Started with ${money(run.config.capital)}`}
        />
        <Metric
          label="NET P&L"
          value={money(account.net)}
          detail={percent(account.returnPercent)}
          tone={account.net >= 0 ? "positive" : "negative"}
        />
        <Metric
          label="AVAILABLE CASH"
          value={money(run.cash)}
          detail="No margin · no borrowing"
        />
        <Metric
          label="OPEN POSITION"
          value={run.quantity ? `${run.quantity} shares` : "Flat"}
          detail={
            run.quantity
              ? `Entry ${money(run.entryPrice)} · unrealized ${money(account.unrealized)}`
              : "Waiting for a buy signal"
          }
        />
        <Metric
          label="REALIZED P&L"
          value={money(run.realized)}
          detail={`${stats.completed} completed round trips · net of fees`}
          tone={run.realized >= 0 ? "positive" : "negative"}
        />
      </section>
      <div className={s.workspace}>
        <div className={s.mainColumn}>
          <section className={s.panel}>
            <div className={s.chartHeader}>
              <div className={s.instrument}>
                <span className={s.symbolIcon}>{run.config.symbol[0]}</span>
                <div>
                  <h2>
                    {run.config.symbol}{" "}
                    <small>{SYMBOLS[run.config.symbol as Symbol].name}</small>
                  </h2>
                  <span>Synthetic · daily candles · USD</span>
                </div>
                <strong>
                  {money(current.close)}
                  <small className={change >= 0 ? s.positive : s.negative}>
                    {percent(change)}
                  </small>
                </strong>
              </div>
              <div className={s.chartTools}>
                <button
                  className={follow ? s.selected : ""}
                  onClick={() => setFollow((v) => !v)}
                  aria-pressed={follow}
                >
                  Follow replay
                </button>
                <button onClick={() => setFitKey((v) => v + 1)}>
                  Fit chart
                </button>
              </div>
            </div>
            <CandleChart
              candles={visible}
              config={run.config}
              orders={run.orders}
              follow={follow}
              fitKey={fitKey}
            />
            <div className={s.replay}>
              <div className={s.replayInfo}>
                <span>
                  <Activity size={14} /> MARKET REPLAY
                </span>
                <strong data-testid="replay-position">
                  {run.cursor + 1} / {candles.length} candles
                </strong>
                <span>{current.time}</span>
              </div>
              <progress
                aria-label="Replay progress"
                value={run.cursor - run.config.longPeriod + 1}
                max={candles.length - run.config.longPeriod}
              />
              <div className={s.replayActions}>
                <button
                  className={s.primary}
                  onClick={start}
                  disabled={run.status === "Running" || validation.length > 0}
                >
                  <Play size={15} />
                  {run.status === "Paused"
                    ? "Resume bot"
                    : run.status === "Complete"
                      ? "Replay again"
                      : "Start bot"}
                </button>
                <button
                  className={s.secondary}
                  onClick={() => setRun(pauseRun)}
                  disabled={run.status !== "Running"}
                >
                  <Pause size={14} />
                  Pause
                </button>
                <button
                  className={s.secondary}
                  disabled={
                    run.status === "Running" ||
                    run.status === "Complete" ||
                    validation.length > 0
                  }
                  onClick={() =>
                    setRun((prev) =>
                      pauseRun(advanceRun(startRun(prev), candles)),
                    )
                  }
                >
                  <StepForward size={14} />
                  Step candle
                </button>
                <label className={s.speed}>
                  Speed
                  <select
                    aria-label="Replay speed"
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                  >
                    <option value={500}>Slow · 500 ms</option>
                    <option value={120}>Normal · 120 ms</option>
                    <option value={35}>Fast · 35 ms</option>
                  </select>
                </label>
              </div>
            </div>
          </section>
          <section className={s.panel}>
            <div className={s.sectionHeading}>
              <div>
                <h2>Performance</h2>
                <p>
                  Calculated from this run. Open positions marked to the latest
                  close.
                </p>
              </div>
              <span className={s.microBadge}>
                {run.config.strategy.toUpperCase()} {run.config.shortPeriod}/
                {run.config.longPeriod}
              </span>
            </div>
            <div className={s.performance}>
              <Metric
                label="ROUND TRIPS"
                value={String(stats.completed)}
                detail={`${stats.wins} wins / ${stats.losses} losses / ${stats.breakeven} flat`}
              />
              <Metric
                label="WIN RATE"
                value={
                  stats.winRate === null ? "—" : stats.winRate.toFixed(1) + "%"
                }
                detail={
                  stats.completed
                    ? "Closed positions only"
                    : "No closed trades yet"
                }
              />
              <Metric
                label="MAX DRAWDOWN"
                value={stats.maxDrawdown.toFixed(2) + "%"}
                detail="Peak-to-trough equity"
              />
              <Metric
                label="TOTAL FEES"
                value={money(run.fees)}
                detail={`${fills.length} simulated fills`}
              />
            </div>
            <div className={s.equityHeading}>
              <strong>Equity curve</strong>
              <span>
                <i />
                Strategy <i className={s.benchmarkDot} />
                Buy & hold
              </span>
            </div>
            <EquityChart points={run.equity} />
            <div className={s.benchmark}>
              <span>
                Buy & hold return{" "}
                <b>
                  {percent(
                    (run.equity.at(-1)!.benchmark / run.config.capital - 1) *
                      100,
                  )}
                </b>
              </span>
              <span>
                Average closed P&L{" "}
                <b>
                  {stats.averagePnl === null ? "—" : money(stats.averagePnl)}
                </b>
              </span>
              <span>
                Profit factor{" "}
                <b>
                  {stats.profitFactor === null
                    ? "—"
                    : Number.isFinite(stats.profitFactor)
                      ? stats.profitFactor.toFixed(2)
                      : "∞"}
                </b>
              </span>
            </div>
          </section>
        </div>
        <aside className={`${s.panel} ${s.strategyPanel}`}>
          <div className={s.sectionHeading}>
            <div>
              <p className={s.eyebrow}>CONFIGURATION</p>
              <h2>Strategy builder</h2>
            </div>
            <SlidersHorizontal size={20} />
          </div>
          <fieldset disabled={busy} className={s.fields}>
            <label>
              Demonstration stock
              <select
                aria-label="Demonstration stock"
                value={draft.symbol}
                onChange={(e) =>
                  configure({ symbol: e.target.value as Symbol })
                }
              >
                {Object.entries(SYMBOLS).map(([symbol, d]) => (
                  <option key={symbol} value={symbol}>
                    {symbol} · {d.name}
                  </option>
                ))}
              </select>
              <small>{SYMBOLS[draft.symbol as Symbol].description}</small>
            </label>
            <label>
              Strategy
              <select
                aria-label="Strategy"
                value={draft.strategy}
                onChange={(e) =>
                  configure({ strategy: e.target.value as Config["strategy"] })
                }
              >
                <option value="sma">SMA crossover</option>
                <option value="ema">EMA crossover</option>
              </select>
            </label>
            <div className={s.fieldPair}>
              <NumberField
                label="Short period"
                value={draft.shortPeriod}
                min={2}
                max={100}
                onChange={(v) => configure({ shortPeriod: v })}
              />
              <NumberField
                label="Long period"
                value={draft.longPeriod}
                min={3}
                max={150}
                onChange={(v) => configure({ longPeriod: v })}
              />
            </div>
            <NumberField
              label="Starting balance (USD)"
              value={draft.capital}
              min={100}
              max={10000000}
              step={100}
              onChange={(v) => configure({ capital: v })}
            />
            <NumberField
              label="Position size (% of cash)"
              value={draft.sizePercent}
              min={1}
              max={100}
              onChange={(v) => configure({ sizePercent: v })}
            />
            <div className={s.fieldPair}>
              <NumberField
                label="Fee / fill (USD)"
                value={draft.fee}
                min={0}
                max={1000}
                step={0.01}
                onChange={(v) => configure({ fee: v })}
              />
              <NumberField
                label="Slippage (bps)"
                value={draft.slippageBps}
                min={0}
                max={100}
                step={1}
                onChange={(v) => configure({ slippageBps: v })}
              />
            </div>
          </fieldset>
          {validation.length > 0 && (
            <div className={s.error} role="alert">
              {validation.map((v) => (
                <p key={v}>{v}</p>
              ))}
            </div>
          )}
          <p className={s.fieldHelp}>
            {busy
              ? "Reset the run to edit parameters. Speed can change during replay."
              : "Changing parameters resets the account and timeline. Previous backtests stay below."}
          </p>
          <button
            className={`${s.primary} ${s.full}`}
            onClick={test}
            disabled={busy || validation.length > 0}
          >
            <Zap size={16} />
            Run backtest
            <ArrowUpRight size={15} />
          </button>
          <div className={s.rules}>
            <h3>Execution model</h3>
            <p>
              <b>01</b> {draft.strategy.toUpperCase()} crossovers on closed
              candles.
            </p>
            <p>
              <b>02</b> Fill at the next open, with adverse slippage and fees.
            </p>
            <p>
              <b>03</b> One long position. Whole shares. Cash only.
            </p>
            <p>
              <b>04</b> Open positions stay open at the end. Final-candle orders
              are canceled.
            </p>
          </div>
          <div className={s.note}>
            <ShieldCheck size={17} />
            <p>
              320 deterministic synthetic business-day candles. No real
              historical performance or future returns are represented.
            </p>
          </div>
        </aside>
      </div>
      <section className={s.panel}>
        <div className={s.sectionHeading}>
          <div>
            <h2>
              Execution history{" "}
              <span className={s.count}>{run.orders.length}</span>
            </h2>
            <p>
              Signals at close → fills at the next available open. Each order
              belongs to this run.
            </p>
          </div>
          <span className={s.microBadge}>SIMULATED EXECUTIONS</span>
        </div>
        <div className={s.tableScroll}>
          <table className={s.table} aria-label="Simulated execution history">
            <thead>
              <tr>
                <th>Fill date / signal close</th>
                <th>Symbol</th>
                <th>Side</th>
                <th>Quantity</th>
                <th>Fill price</th>
                <th>Fees</th>
                <th>Status</th>
                <th>Realized P&L</th>
              </tr>
            </thead>
            <tbody>
              {[...run.orders].reverse().map((o) => (
                <tr key={o.id}>
                  <td>
                    {o.time ?? "Awaiting next open"}
                    <small>{o.signalTime} signal</small>
                  </td>
                  <td>{o.symbol}</td>
                  <td>
                    <span className={o.side === "BUY" ? s.buy : s.sell}>
                      {o.side}
                    </span>
                  </td>
                  <td>{o.quantity || "—"}</td>
                  <td>{o.price ? money(o.price) : "—"}</td>
                  <td>{o.status === "filled" ? money(o.fee) : "—"}</td>
                  <td>
                    <span className={s.orderStatus}>{o.status}</span>
                    {o.reason && <small>{o.reason}</small>}
                  </td>
                  <td
                    className={
                      (o.realizedPnl ?? 0) >= 0 ? s.positive : s.negative
                    }
                  >
                    {o.realizedPnl === undefined ? "—" : money(o.realizedPnl)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!run.orders.length && (
          <div className={s.empty}>
            <Activity size={24} />
            <h3>Waiting for the first crossover</h3>
            <p>
              Start the bot or run a backtest. Signals and simulated fills will
              appear here.
            </p>
          </div>
        )}
      </section>
      <section className={s.panel}>
        <div className={s.sectionHeading}>
          <div>
            <h2>Compare backtests</h2>
            <p>
              Up to five configurations from this browser session. Results are
              calculated, never preset.
            </p>
          </div>
          <button
            className={s.secondary}
            disabled={!comparisons.length}
            onClick={() => setComparisons([])}
          >
            Clear comparisons
          </button>
        </div>
        {comparisons.length ? (
          <div className={s.tableScroll}>
            <table className={s.table} aria-label="Backtest comparisons">
              <thead>
                <tr>
                  <th>Instrument / strategy</th>
                  <th>Assumptions</th>
                  <th>Ending equity</th>
                  <th>Return</th>
                  <th>Drawdown</th>
                  <th>Round trips</th>
                </tr>
              </thead>
              <tbody>
                {comparisons.map((v) => (
                  <tr key={JSON.stringify(v.config)}>
                    <td>
                      {v.config.symbol} · {v.config.strategy.toUpperCase()}{" "}
                      {v.config.shortPeriod}/{v.config.longPeriod}
                    </td>
                    <td>
                      {v.config.sizePercent}% cash · {money(v.config.fee)}/fill
                      · {v.config.slippageBps} bps
                      <small>{money(v.config.capital)} initial</small>
                    </td>
                    <td>{money(v.equity)}</td>
                    <td
                      className={v.returnPercent >= 0 ? s.positive : s.negative}
                    >
                      {percent(v.returnPercent)}
                    </td>
                    <td>{v.drawdown.toFixed(2)}%</td>
                    <td>{v.trades}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={s.compareEmpty}>
            Run your first backtest, then change a period or ticker to compare
            outcomes. <ChevronRight size={16} />
          </div>
        )}
      </section>
      <footer className={s.footer}>
        <span>
          TradeX Algo Preview · Local simulation only · No broker is connected.
        </span>
        <span>
          Charts:{" "}
          <a
            href="https://www.tradingview.com/"
            target="_blank"
            rel="noreferrer"
          >
            TradingView Lightweight Charts™
          </a>{" "}
          · © 2025 TradingView, Inc. · Apache 2.0
        </span>
      </footer>
      {savedHistory && <section className={s.panel}>
        <h2>Save completed simulation</h2>
        <p>This saves a server-recalculated full synthetic backtest for the selected settings. It never places broker orders.</p>
        <button type="button" disabled={saving || busy || validation.length > 0} onClick={async () => {
          setSaving(true);
          try {
            const response = await fetch("/api/research/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "terminal", config: draft }) });
            const data = await response.json();
            setSaved(response.ok ? "Saved simulation " + data.id : data.message ?? "Simulation could not be saved.");
          } catch { setSaved("Simulation could not be saved."); } finally { setSaving(false); }
        }}>Save simulation</button>
        <p role="status">{saved}</p>
        <ExecutionHistory tools={["terminal"]} refreshKey={saved} />
      </section>}
    </Container>
  );
}
function Metric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "positive" | "negative";
}) {
  return (
    <div className={s.metric}>
      <span>{label}</span>
      <strong className={tone ? s[tone] : undefined}>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <label>
      {label}
      <input
        aria-label={label}
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number.isNaN(value) ? "" : value}
        onChange={(e) =>
          onChange(e.target.value === "" ? NaN : Number(e.target.value))
        }
      />
    </label>
  );
}
