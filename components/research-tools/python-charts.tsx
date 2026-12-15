"use client";
import { useEffect, useRef } from "react";
import {
  createChart,
  ColorType,
  AreaSeries,
  LineSeries,
  CandlestickSeries,
  createSeriesMarkers,
} from "lightweight-charts";
import type { PythonResult } from "@/lib/python-lab/contracts";
import s from "./tools.module.css";

const appearance = {
  autoSize: true,
  layout: {
    background: { type: ColorType.Solid, color: "#101b29" },
    textColor: "#b0c0d2",
    attributionLogo: true,
  },
  grid: { vertLines: { color: "#233347" }, horzLines: { color: "#233347" } },
  timeScale: { borderColor: "#293b50" },
};
export default function PythonCharts({ result }: { result: PythonResult }) {
  const equity = useRef<HTMLDivElement>(null);
  const candles = useRef<HTMLDivElement>(null);
  const drawdown = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!equity.current || !candles.current || !drawdown.current) return;
    const equityChart = createChart(equity.current, {
      ...appearance,
      height: 250,
    });
    const performance = equityChart.addSeries(AreaSeries, {
      lineColor: "#7de6c4",
      topColor: "#7de6c430",
      bottomColor: "#7de6c400",
    });
    const benchmark = equityChart.addSeries(LineSeries, {
      color: "#b19ce7",
      lineWidth: 1,
      lineStyle: 2,
    });
    performance.setData(
      result.equity.map((point) => ({ time: point.time, value: point.equity })),
    );
    benchmark.setData(
      result.equity.map((point) => ({
        time: point.time,
        value: point.benchmark,
      })),
    );
    equityChart.timeScale().fitContent();
    const drawdownChart = createChart(drawdown.current, { ...appearance, height: 180 });
    const decline = drawdownChart.addSeries(AreaSeries, {
      lineColor: "#ee8c9d",
      topColor: "#ee8c9d08",
      bottomColor: "#ee8c9d50",
      priceFormat: { type: "percent", precision: 2, minMove: 0.01 },
    });
    let peak = result.metrics.startingEquity;
    decline.setData(result.equity.map(point => {
      peak = Math.max(peak, point.equity);
      return { time: point.time, value: (point.equity / peak - 1) * 100 };
    }));
    drawdownChart.timeScale().fitContent();
    const priceChart = createChart(candles.current, {
      ...appearance,
      height: 340,
    });
    const price = priceChart.addSeries(CandlestickSeries, {
      upColor: "#6bdfba",
      downColor: "#ee8c9d",
      borderVisible: false,
      wickUpColor: "#6bdfba",
      wickDownColor: "#ee8c9d",
    });
    price.setData(
      result.candles.map((bar) => ({
        time: bar.time,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      })),
    );
    for (const [key, color] of [
      ["fast", "#8ac9ff"],
      ["slow", "#c39bea"],
      ["rsi", "#e4bf7e"],
    ] as const) {
      const values = result.indicators[key];
      if (!values) continue;
      const line = priceChart.addSeries(LineSeries, {
        color,
        lineWidth: 1,
        priceLineVisible: false,
        ...(key === "rsi" ? { priceScaleId: "left" } : {}),
      });
      line.setData(
        values.flatMap((value, index) =>
          value === null ? [] : [{ time: result.candles[index].time, value }],
        ),
      );
    }
    const marks = createSeriesMarkers(
      price,
      result.orders
        .filter((order) => order.status === "filled")
        .map((order) => ({
          time: order.time!,
          position:
            order.side === "BUY"
              ? ("belowBar" as const)
              : ("aboveBar" as const),
          shape:
            order.side === "BUY"
              ? ("arrowUp" as const)
              : ("arrowDown" as const),
          color: order.side === "BUY" ? "#7de6c4" : "#ee8c9d",
          text: order.side + " " + order.quantity,
        })),
    );
    priceChart.timeScale().fitContent();
    return () => {
      marks.detach();
      equityChart.remove();
      drawdownChart.remove();
      priceChart.remove();
    };
  }, [result]);
  return (
    <>
      <section className={s.panel}>
        <h2>Equity curve</h2>
        <p>
          Strategy equity in green · Buy-and-hold in purple · Calculated by
          Python
        </p>
        <div
          ref={equity}
          className={s.chart}
          style={{ height: 250 }}
          role="img"
          aria-label="Python strategy equity and buy-and-hold curve"
        />
      </section>
      <section className={s.panel}>
        <h2>Strategy drawdown</h2>
        <p>Equity decline from the running high, shown as a percentage.</p>
        <div ref={drawdown} className={s.chart} style={{ height: 180 }}
          role="img" aria-label="Strategy drawdown from peak equity" />
      </section>
      <section className={s.panel}>
        <h2>Prices and simulated fills</h2>
        <p>
          {result.config.symbol} · Daily OHLC prices · Arrows show executed buy
          and sell orders
        </p>
        <div
          ref={candles}
          className={s.chart}
          style={{ height: 340 }}
          role="img"
          aria-label="Historical candles and Python buy and sell markers"
        />
        <p>
          {result.config.strategy === "rsi"
            ? "Python RSI on the left scale."
            : "Python fast average in blue and slow average in purple."}{" "}
          Scroll to zoom and drag to explore.
        </p>
      </section>
    </>
  );
}
