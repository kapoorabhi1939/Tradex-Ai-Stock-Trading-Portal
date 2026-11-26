import type { MarketCandle } from "../market-data/types";
import {
  normalizeHistory,
  numeric as marketNumber,
} from "../market-data/normalizers";
import { record, validateSeries, validDate, type Series } from "./contracts";
import { DAY, type LiveInput } from "./live-contracts";
import { INSTRUMENTS } from "./universe";

export type LiveSeries = Series & {
  retrievedAt: string;
  adjustment: "splits";
  gaps: string[];
};
export const marketParams = (
  input: Pick<LiveInput, "symbol" | "start" | "end">,
) => ({
  symbol: input.symbol,
  exchange: INSTRUMENTS[input.symbol][3],
  interval: "1day",
  start_date: input.start,
  end_date: input.end,
  outputsize: "400",
  order: "asc",
  adjust: "splits",
});

export function parseLiveSeries(
  raw: unknown,
  input: Pick<LiveInput, "symbol" | "start" | "end">,
  retrievedAt: string,
  stale = false,
): LiveSeries {
  const exchange = INSTRUMENTS[input.symbol][3];
  if (
    !record(raw) ||
    raw.status !== "ok" ||
    !record(raw.meta) ||
    !Array.isArray(raw.values) ||
    raw.values.length > 400 ||
    raw.meta.symbol !== input.symbol ||
    raw.meta.interval !== "1day" ||
    raw.meta.currency !== "USD" ||
    raw.meta.exchange !== exchange ||
    (exchange === "NASDAQ"
      ? !["XNGS", "XNAS", "XNMS", "XNCM"].includes(String(raw.meta.mic_code))
      : raw.meta.mic_code !== "XNYS") ||
    raw.meta.exchange_timezone !== "America/New_York" ||
    raw.meta.type !== "Common Stock" ||
    (raw.meta.adjust !== undefined && raw.meta.adjust !== "splits")
  ) {
    throw Error(
      "Twelve Data returned an unexpected listing, interval or adjustment.",
    );
  }
  const unique = new Map<string, MarketCandle>();
  for (const value of raw.values) {
    if (
      !record(value) ||
      !validDate(value.datetime) ||
      value.datetime < input.start ||
      value.datetime > input.end ||
      (value.volume != null &&
        (marketNumber(value.volume) === null ||
          marketNumber(value.volume)! < 0))
    ) {
      throw Error("Twelve Data returned invalid daily OHLCV.");
    }
    const [bar] = normalizeHistory({ values: [value] });
    const duplicate = unique.get(bar.date);
    if (duplicate && JSON.stringify(duplicate) !== JSON.stringify(bar))
      throw Error("Twelve Data returned conflicting duplicate candles.");
    unique.set(bar.date, bar);
  }
  const bars = [...unique.values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  if (bars.length < 80)
    throw Error(
      "Twelve Data returned fewer than 80 valid daily candles for this range.",
    );
  const last = bars.at(-1)!;
  const gaps: string[] = [];
  const dates = new Set(bars.map((bar) => bar.date));
  for (let t = Date.parse(input.start); t <= Date.parse(input.end); t += DAY) {
    const d = new Date(t);
    if (
      d.getUTCDay() > 0 &&
      d.getUTCDay() < 6 &&
      !dates.has(d.toISOString().slice(0, 10))
    ) {
      gaps.push(d.toISOString().slice(0, 10));
    }
  }
  const extendedGap = bars.some(
    (bar, i) =>
      i > 0 && Date.parse(bar.date) - Date.parse(bars[i - 1].date) > 7 * DAY,
  );
  return {
    ...validateSeries(
      {
        symbol: input.symbol,
        bars,
        retrievedAt,
        stale:
          stale ||
          Date.parse(input.end) - Date.parse(last.date) > 7 * DAY ||
          Date.parse(bars[0].date) - Date.parse(input.start) > 7 * DAY ||
          extendedGap,
        source: {
          id: "twelve-data-" + input.symbol.toLowerCase(),
          title: `Twelve Data · ${exchange} daily OHLCV (split-adjusted)`,
          kind: "historical",
          date: last.date,
        },
      },
      input.symbol,
      input.end,
      "twelve-data",
    ),
    retrievedAt,
    adjustment: "splits",
    gaps,
  };
}
