import { mkdirSync, openSync, closeSync } from "node:fs";
import path from "node:path";
import { researchRoot } from "./research-storage";

export function reserveResearchMarketCredit(root = researchRoot(), env: Record<string, string | undefined> = process.env, now = new Date()) {
  const minute = Number(env.TRADEX_AGENT_MARKET_CREDITS_PER_MINUTE || 1), daily = Number(env.TRADEX_AGENT_MARKET_CREDITS_PER_DAY || 15);
  if (!Number.isInteger(minute) || minute < 1 || minute > 7 || !Number.isInteger(daily) || daily < 1 || daily > 750)
    throw Error("Twelve Data research credit configuration is invalid.");
  function take(dir: string, count: number) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    for (let i = 0; i < count; i++) {
      try { closeSync(openSync(path.join(dir, String(i)), "wx", 0o600)); return; }
      catch (e) { if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw Error("Twelve Data research budget storage unavailable."); }
    }
    throw Error("Twelve Data research credit limit reached.");
  }
  // Failed/ambiguous calls keep their slots. Restarting the container never resets the budget.
  take(path.join(root, "market-budget", "daily", now.toISOString().slice(0, 10)), daily);
  take(path.join(root, "market-budget", "minute", String(Math.floor(now.getTime() / 60000))), minute);
}
