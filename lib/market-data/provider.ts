import "server-only";
import { cache } from "react";
import { twelveData } from "./twelve-data";
import { symbolKey } from "./normalizers";
export const market = twelveData;
export const getInstrument = cache(async (input: string) => {
  const symbol = symbolKey(input);
  const baseSymbol = symbol.split(":", 1)[0];
  const result = await market.search(baseSymbol);
  return (
    result.data?.find((instrument) => instrument.symbol === baseSymbol) ?? null
  );
});
export const getAsset = cache(async (input: string) => {
  const symbol = symbolKey(input);
  const [quotes, history] = await Promise.all([
    market.quotes([symbol]),
    market.history(symbol),
  ]);
  return { symbol, quote: quotes[symbol], history };
});
