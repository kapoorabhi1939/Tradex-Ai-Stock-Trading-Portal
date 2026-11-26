import { record } from "../agent-preview/contracts";
import {
  INDEXES,
  type IndexId,
  type IndexCandle,
  type InstrumentSnapshot,
} from "./contracts";

export function verifiedProxy(
  index: IndexId,
  raw: unknown,
  interval: "1day" | "5min",
): IndexCandle[] {
  if (!record(raw) || !record(raw.meta) || !Array.isArray(raw.values))
    throw Error("Provider history is unavailable.");
  const meta = raw.meta;
  const expected = INDEXES[index];
  const allowedMic = index === "NDX" ? ["XNMS", "XNAS", "XNGS"] : ["ARCX"];
  if (
    meta.symbol !== expected.proxy ||
    meta.type !== "ETF" ||
    meta.currency !== "USD" ||
    !allowedMic.includes(String(meta.mic_code)) ||
    meta.exchange_timezone !== "America/New_York" ||
    meta.interval !== interval ||
    !["NYSE", "NYSE ARCA", "NASDAQ"].includes(
      String(meta.exchange).toUpperCase(),
    )
  )
    throw Error(
      "The provider returned an unexpected asset type, listing, currency or symbol. No forecast was calculated.",
    );
  const bars = raw.values
    .map((value) => {
      if (!record(value) || typeof value.datetime !== "string")
        throw Error("Invalid historical candle.");
      const date =
        interval === "1day"
          ? value.datetime
          : value.datetime.replace(" ", "T") + "Z";
      if (
        !(
          interval === "1day"
            ? /^\d{4}-\d{2}-\d{2}$/
            : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
        ).test(date) ||
        !Number.isFinite(Date.parse(date))
      )
        throw Error("Invalid observation timestamp.");
      const values = ["open", "high", "low", "close"].map((field) =>
        typeof value[field] === "string" && !value[field].trim()
          ? NaN
          : Number(value[field]),
      );
      if (
        values.some(
          (number) =>
            !Number.isFinite(number) || number <= 0 || number > 10_000_000,
        ) ||
        values[1] < Math.max(values[0], values[2], values[3]) ||
        values[2] > Math.min(values[0], values[3])
      )
        throw Error("Invalid historical price.");
      const volume = value.volume == null ? null : Number(value.volume);
      if (volume !== null && (!Number.isFinite(volume) || volume < 0))
        throw Error("Invalid historical volume.");
      return {
        date,
        open: values[0],
        high: values[1],
        low: values[2],
        close: values[3],
        volume,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  if (
    !bars.length ||
    bars.length > 2000 ||
    new Set(bars.map((bar) => bar.date)).size !== bars.length
  )
    throw Error("Missing or duplicate historical observations.");
  return bars;
}

export function proxySnapshot(
  index: IndexId,
  dailyRaw: unknown,
  intradayRaw: unknown,
  retrievedAt: string,
): InstrumentSnapshot {
  const daily = verifiedProxy(index, dailyRaw, "1day");
  const intraday = intradayRaw ? verifiedProxy(index, intradayRaw, "5min") : [];
  const meta = (dailyRaw as { meta: { exchange: string; mic_code: string } })
    .meta;
  return {
    index,
    symbol: INDEXES[index].proxy,
    name: INDEXES[index].proxyName,
    type: "ETF",
    currency: "USD",
    exchange: meta.exchange,
    mic: meta.mic_code,
    retrievedAt,
    daily,
    intraday,
  };
}
