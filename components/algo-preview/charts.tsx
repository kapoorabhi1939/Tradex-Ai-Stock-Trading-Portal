"use client";
/*! TradingView Lightweight Charts™ — Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/ — Apache-2.0 */
import { useEffect, useRef, useState } from "react";
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  AreaSeries,
  ColorType,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type Time,
} from "lightweight-charts";
import { averages } from "@/lib/algo-preview/strategy";
import type {
  Candle,
  Config,
  Order,
  EquityPoint,
} from "@/lib/algo-preview/types";
import s from "./terminal.module.css";
const options = {
  layout: {
    background: { type: ColorType.Solid, color: "#101925" },
    textColor: "#98acc2",
    attributionLogo: true,
  },
  grid: { vertLines: { color: "#1b293a" }, horzLines: { color: "#1b293a" } },
  rightPriceScale: { borderColor: "#26374a" },
  timeScale: { borderColor: "#26374a", rightOffset: 5 },
  crosshair: {
    vertLine: { color: "#748ca6", labelBackgroundColor: "#293c51" },
    horzLine: { color: "#748ca6", labelBackgroundColor: "#293c51" },
  },
};
export function CandleChart({
  candles,
  config,
  orders,
  follow,
  fitKey,
}: {
  candles: Candle[];
  config: Config;
  orders: Order[];
  follow: boolean;
  fitKey: number;
}) {
  const el = useRef<HTMLDivElement>(null),
    ref = useRef<{
      chart: IChartApi;
      price: ISeriesApi<"Candlestick">;
      fast: ISeriesApi<"Line">;
      slow: ISeriesApi<"Line">;
      markers: ISeriesMarkersPluginApi<Time>;
    } | null>(null),
    lookup = useRef(new Map<string, Candle>()),
    priorFit = useRef("");
  const [hover, setHover] = useState<Candle | null>(null);
  useEffect(() => {
    if (!el.current) return;
    const chart = createChart(el.current, {
        ...options,
        autoSize: true,
        height: 430,
      }),
      price = chart.addSeries(CandlestickSeries, {
        upColor: "#50d7b0",
        downColor: "#f1778d",
        borderVisible: false,
        wickUpColor: "#50d7b0",
        wickDownColor: "#f1778d",
      }),
      fast = chart.addSeries(LineSeries, {
        color: "#62baff",
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      }),
      slow = chart.addSeries(LineSeries, {
        color: "#d6a5ff",
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      }),
      markers = createSeriesMarkers(price, []);
    ref.current = { chart, price, fast, slow, markers };
    chart.subscribeCrosshairMove((p) =>
      setHover(p.time ? (lookup.current.get(String(p.time)) ?? null) : null),
    );
    return () => {
      markers.detach();
      chart.remove();
      ref.current = null;
    };
  }, []);
  useEffect(() => {
    const api = ref.current;
    if (!api) return;
    lookup.current = new Map(candles.map((c) => [c.time, c]));
    api.price.setData(
      candles.map((c) => ({
        time: c.time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );
    const ma = averages(candles, config);
    api.fast.setData(
      ma.fast.flatMap((v, i) =>
        v === null ? [] : [{ time: candles[i].time, value: v }],
      ),
    );
    api.slow.setData(
      ma.slow.flatMap((v, i) =>
        v === null ? [] : [{ time: candles[i].time, value: v }],
      ),
    );
    api.markers.setMarkers(
      orders
        .filter((o) => o.status === "filled")
        .map((o) => ({
          time: o.time!,
          position: o.side === "BUY" ? "belowBar" : "aboveBar",
          shape: o.side === "BUY" ? "arrowUp" : "arrowDown",
          color: o.side === "BUY" ? "#50d7b0" : "#f1778d",
          text: `${o.side} ${o.quantity}`,
        })),
    );
    const key = [
      config.symbol,
      config.strategy,
      config.shortPeriod,
      config.longPeriod,
      fitKey,
    ].join(":");
    if (key !== priorFit.current) {
      api.chart.timeScale().fitContent();
      priorFit.current = key;
    } else if (follow) api.chart.timeScale().scrollToRealTime();
  }, [candles, config, orders, follow, fitKey]);
  const c = hover ?? candles.at(-1);
  return (
    <>
      <div className={s.ohlc} aria-label="Candle details">
        {c && (
          <>
            <strong>{c.time}</strong>
            <span>O {c.open.toFixed(2)}</span>
            <span>H {c.high.toFixed(2)}</span>
            <span>L {c.low.toFixed(2)}</span>
            <span>C {c.close.toFixed(2)}</span>
            <span>Vol {(c.volume / 1000000).toFixed(2)}M</span>
          </>
        )}
      </div>
      <div
        ref={el}
        className={s.candleChart}
        aria-label="Interactive synthetic candlestick chart"
        role="img"
      />
      <div className={s.legend}>
        <span style={{ color: "#62baff" }}>
          ━ {config.strategy.toUpperCase()} {config.shortPeriod}
        </span>
        <span style={{ color: "#d6a5ff" }}>
          ━ {config.strategy.toUpperCase()} {config.longPeriod}
        </span>
        <span>▲ Buy fill · ▼ Sell fill</span>
        <span>Scroll to zoom · drag to pan</span>
      </div>
    </>
  );
}
export function EquityChart({ points }: { points: EquityPoint[] }) {
  const el = useRef<HTMLDivElement>(null),
    ref = useRef<{
      chart: IChartApi;
      equity: ISeriesApi<"Area">;
      benchmark: ISeriesApi<"Line">;
    } | null>(null);
  useEffect(() => {
    if (!el.current) return;
    const chart = createChart(el.current, {
        ...options,
        height: 155,
        autoSize: true,
      }),
      equity = chart.addSeries(AreaSeries, {
        lineColor: "#50d7b0",
        topColor: "#50d7b033",
        bottomColor: "#50d7b000",
        lineWidth: 2,
        priceLineVisible: false,
      }),
      benchmark = chart.addSeries(LineSeries, {
        color: "#a391d1",
        lineWidth: 1,
        lineStyle: 2,
        priceLineVisible: false,
      });
    ref.current = { chart, equity, benchmark };
    return () => {
      chart.remove();
      ref.current = null;
    };
  }, []);
  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    a.equity.setData(points.map((p) => ({ time: p.time, value: p.equity })));
    a.benchmark.setData(
      points.map((p) => ({ time: p.time, value: p.benchmark })),
    );
    a.chart.timeScale().fitContent();
  }, [points]);
  return (
    <div
      ref={el}
      className={s.equityChart}
      role="img"
      aria-label="Simulated account equity and buy-and-hold benchmark"
    />
  );
}
