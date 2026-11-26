"use client";
import { useId, useState } from "react";
import { marketMoney } from "@/lib/format";
import {
  historyWithAverage,
  type ClosingObservation,
} from "@/lib/chart-history";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Brush,
} from "recharts";

export function PriceChart({
  bars,
  symbol,
  currency,
  simulated = false,
}: {
  bars: ClosingObservation[];
  symbol: string;
  currency: string;
  simulated?: boolean;
}) {
  const [period, setPeriod] = useState(60),
    [overlay, setOverlay] = useState(false);
  const [observation, setObservation] = useState<number | null>(null);
  const [range, setRange] = useState<{
    startIndex: number;
    endIndex: number;
  } | null>(null);
  const id = useId().replaceAll(":", "");
  const window = simulated ? 3 : 20;
  const points = historyWithAverage(bars, window).slice(-period);
  const money = (v: number) =>
    marketMoney(v, currency, symbol.includes("/") ? 5 : undefined);
  if (!points.length)
    return (
      <p role="status">
        No price history available. No sample prices are substituted.
      </p>
    );
  const start = Math.min(range?.startIndex ?? 0, points.length - 1);
  const end = Math.max(
    start,
    Math.min(range?.endIndex ?? points.length - 1, points.length - 1),
  );
  const selectedIndex = Math.max(start, Math.min(observation ?? end, end));
  const selected = points[selectedIndex];
  function choose(n: number) {
    setPeriod(n);
    setRange(null);
    setObservation(null);
  }
  const periods: [number, string][] = simulated
    ? [
        [3, "3 samples"],
        [bars.length, "All samples"],
      ]
    : [
        [20, "1M"],
        [60, "3M"],
        [120, "6M"],
        [260, "1Y"],
        [bars.length, "All"],
      ];
  return (
    <div className="price-chart">
      <div className="chart-toolbar">
        <span className="chart-legend">
          {simulated ? "SIMULATED sample prices" : "Daily closing price"} ·{" "}
          {currency}
        </span>
        <div className="segmented" aria-label="Chart timeframe">
          {periods
            .filter(
              ([n, label]) =>
                label.startsWith("All") ||
                simulated ||
                bars.length >= Math.min(n, 200),
            )
            .map(([n, label]) => (
              <button
                type="button"
                key={label}
                aria-pressed={Math.min(period, bars.length) === n}
                className={
                  Math.min(period, bars.length) === n ? "selected" : ""
                }
                onClick={() => choose(n)}
              >
                {label}
              </button>
            ))}
        </div>
      </div>
      <label className="chart-overlay">
        <input
          type="checkbox"
          checked={overlay}
          disabled={bars.length < window}
          onChange={(e) => setOverlay(e.target.checked)}
        />{" "}
        {window}-observation simple moving average
        {bars.length < window && " · insufficient history"}
      </label>
      <div
        className="chart-canvas"
        role="img"
        aria-label={
          symbol +
          ": " +
          points.length +
          (simulated ? " simulated observations" : " daily observations")
        }
      >
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={0}
          initialDimension={{ width: 650, height: 320 }}
        >
          <ComposedChart
            data={points}
            margin={{ top: 20, right: 4, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--accent)"
                  stopOpacity={0.25}
                />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="2 6"
            />
            <XAxis
              dataKey="date"
              tickFormatter={(v) =>
                simulated ? String(v) : String(v).slice(5, 10)
              }
              minTickGap={40}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            />
            <YAxis
              domain={["auto", "auto"]}
              orientation="right"
              width={64}
              tickFormatter={(v) =>
                Number(v).toLocaleString("en-US", {
                  maximumFractionDigits: symbol.includes("/") ? 5 : 1,
                })
              }
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            />
            <Tooltip
              formatter={(v, name) => [
                money(Number(v)),
                name === "sma"
                  ? window + "-observation SMA"
                  : simulated
                    ? "Sample price"
                    : "Close",
              ]}
              contentStyle={{
                background: "var(--surface-elevated)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                color: "var(--text-primary)",
              }}
            />
            <Area
              type="linear"
              dataKey="close"
              stroke="var(--accent)"
              strokeWidth={2}
              fill={"url(#" + id + ")"}
              isAnimationActive={false}
            />
            {overlay && (
              <Line
                dataKey="sma"
                type="linear"
                stroke="var(--warning)"
                strokeWidth={2}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            )}
            {points.length > 3 && (
              <Brush
                key={period}
                ariaLabel="Price history range"
                dataKey="date"
                height={24}
                stroke="var(--accent)"
                fill="var(--surface-elevated)"
                startIndex={start}
                endIndex={end}
                travellerWidth={10}
                tickFormatter={(v) => String(v)}
                onChange={(r) => {
                  if (r.startIndex !== undefined && r.endIndex !== undefined)
                    setRange({
                      startIndex: r.startIndex,
                      endIndex: r.endIndex,
                    });
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-footnote">
        <span>
          {points[start].date} — {points[end].date}
        </span>
        <span>{end - start + 1} observations</span>
      </div>
      <label className="chart-explorer">
        Explore an observation
        <input
          aria-label="Price history observation"
          type="range"
          min={start}
          max={end}
          value={selectedIndex}
          onChange={(e) => setObservation(Number(e.target.value))}
        />
      </label>
      <p className="chart-observation">
        <strong>{selected.date}</strong> ·{" "}
        {simulated ? "Sample price" : "Close"} {money(selected.close)}
        {overlay && selected.sma !== null && " · SMA " + money(selected.sma)}
      </p>
      <small>
        {simulated
          ? "Existing simulated mover fixtures only. Not historical live prices."
          : "Timeframes, exploration and SMA use the supplied provider history; no additional API request."}
      </small>
    </div>
  );
}
