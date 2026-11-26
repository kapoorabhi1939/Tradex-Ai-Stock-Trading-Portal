// SEC registrant CIK and US primary listing. WMT moved to Nasdaq in December 2025.
export const INSTRUMENTS = {
  MSFT: ["Microsoft", "Technology", "0000789019", "NASDAQ"],
  JPM: ["JPMorgan Chase", "Financials", "0000019617", "NYSE"],
  XOM: ["Exxon Mobil", "Energy", "0000034088", "NYSE"],
  AAPL: ["Apple", "Technology", "0000320193", "NASDAQ"],
  JNJ: ["Johnson & Johnson", "Health care", "0000200406", "NYSE"],
  NVDA: ["NVIDIA", "Technology", "0001045810", "NASDAQ"],
  TSLA: ["Tesla", "Consumer discretionary", "0001318605", "NASDAQ"],
  AMZN: ["Amazon", "Consumer discretionary", "0001018724", "NASDAQ"],
  GOOGL: ["Alphabet", "Communication services", "0001652044", "NASDAQ"],
  META: ["Meta Platforms", "Communication services", "0001326801", "NASDAQ"],
  AMD: ["Advanced Micro Devices", "Technology", "0000002488", "NASDAQ"],
  AVGO: ["Broadcom", "Technology", "0001730168", "NASDAQ"],
  NFLX: ["Netflix", "Communication services", "0001065280", "NASDAQ"],
  BAC: ["Bank of America", "Financials", "0000070858", "NYSE"],
  V: ["Visa", "Financials", "0001403161", "NYSE"],
  MA: ["Mastercard", "Financials", "0001141391", "NYSE"],
  CVX: ["Chevron", "Energy", "0000093410", "NYSE"],
  UNH: ["UnitedHealth Group", "Health care", "0000731766", "NYSE"],
  COST: ["Costco Wholesale", "Consumer staples", "0000909832", "NASDAQ"],
  WMT: ["Walmart", "Consumer staples", "0000104169", "NASDAQ"],
} as const;

export type LiveSymbol = keyof typeof INSTRUMENTS;
export const LIVE_UNIVERSE = Object.keys(INSTRUMENTS) as LiveSymbol[];

export function isLiveSymbol(value: unknown): value is LiveSymbol {
  return typeof value === "string" && Object.hasOwn(INSTRUMENTS, value);
}

export function discoveryUniverse(configured?: string) {
  if (!configured?.trim()) return LIVE_UNIVERSE;
  const symbols = [
    ...new Set(
      configured.split(",").map((symbol) => symbol.trim().toUpperCase()),
    ),
  ];
  if (!symbols.length || !symbols.every(isLiveSymbol))
    throw Error("Invalid configured discovery universe.");
  return symbols;
}
