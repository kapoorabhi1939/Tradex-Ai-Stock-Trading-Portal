import { accountResearchAccess } from "@/lib/agent-preview/account-access";
import { labError, readLabBody } from "@/lib/agent-preview/http";
import { privateHeaders } from "@/lib/research-access";
import { record } from "@/lib/agent-preview/contracts";
import { listResearchHistory, readResearchHistory, saveResearchHistory, researchTools, type ResearchTool } from "@/lib/research-storage";
import { backtest, validateConfig } from "@/lib/algo-preview/engine";
import { DEFAULT_CONFIG, type Config, type Symbol } from "@/lib/algo-preview/types";
import { syntheticCandles } from "@/lib/algo-preview/data";
import { acquireResearchCompute } from "@/lib/research-compute";
import { hostedResearchConfigured } from "@/lib/hosted-research-policy";
import { getUserPlan } from "@/lib/membership/server";
import { indexResearchAllowed, pythonResearchAllowed } from "@/lib/research-entitlements";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const access = await accountResearchAccess(request);
  if ("error" in access) return access.error;
  try {
    const body = await readLabBody(request);
    if (!record(body)) return labError("Invalid history request.", 400);
    const displayAllowed = !hostedResearchConfigured() || process.env.TRADEX_MARKET_DISPLAY_APPROVED === "true";
    if (body.action === "list")
      return Response.json({ items: listResearchHistory(access.scope).filter(item => item.simulated || displayAllowed) }, { headers: privateHeaders });
    if (body.action === "get" && researchTools.includes(body.tool as ResearchTool) && typeof body.id === "string") {
      const entry = readResearchHistory(access.scope, body.tool as ResearchTool, body.id);
      if (!entry.simulated && !displayAllowed)
        return labError("Saved provider observations require market-data display approval.", 403);
      if (entry.tool === "index" || entry.tool === "python") {
        const { plan } = await getUserPlan();
        const symbol = (entry.result as { config?: { symbol?: string } })?.config?.symbol;
        const allowed = entry.tool === "index" ? indexResearchAllowed(plan)
          : typeof symbol === "string" && pythonResearchAllowed(plan, symbol);
        if (!allowed) return labError("Your current membership does not include this saved instrument.", 403);
      }
      return Response.json(entry, { headers: privateHeaders });
    }
    if (body.action === "terminal" && record(body.config)) {
      if (Object.keys(body.config).sort().join() !== Object.keys(DEFAULT_CONFIG).sort().join()) return labError("Unsupported simulation settings.", 400);
      const config = body.config as Config;
      if (!["AAPL", "TSLA", "NVDA"].includes(config.symbol) || validateConfig(config, 320).length) return labError("Invalid simulation settings.", 400);
      const release = acquireResearchCompute();
      if (!release) return labError("Another research or Python calculation is active.", 429);
      try {
        const result = backtest(config, syntheticCandles(config.symbol as Symbol));
        const id = saveResearchHistory(access.scope, "terminal", config.symbol + " · " + config.strategy + " simulation", true, result);
        return Response.json({ id }, { headers: privateHeaders });
      } finally { release(); }
    }
    return labError("Unsupported history action.", 400);
  } catch { return labError("The private research artifact could not be opened or saved.", 422); }
}
