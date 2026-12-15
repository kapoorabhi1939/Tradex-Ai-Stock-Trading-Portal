import {
  privateHeaders,
  privatePost,
  researchUser,
  researchProductionReady,
  researchToolAccountAllowed,
} from "@/lib/research-access";
import { readLabBody } from "@/lib/agent-preview/http";
import { executeBacktest, strategyCode } from "@/lib/python-lab/server";
import { parsePythonInput } from "@/lib/python-lab/contracts";
import { getUserPlan } from "@/lib/membership/server";
import { pythonResearchAllowed } from "@/lib/research-entitlements";
import { acquireResearchCompute } from "@/lib/research-compute";
import { accountResearchScope } from "@/lib/agent-preview/account-scope";
import { saveResearchHistory } from "@/lib/research-storage";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const reply = (value: unknown, status = 200) =>
    Response.json(value, { status, headers: privateHeaders });
  if (!privatePost(request))
    return reply({ error: "Request origin rejected." }, 403);
  const user = await researchUser();
  if (!user)
    return reply({ error: "Sign in to use the Python Strategy Lab." }, 401);
  if (!(await researchToolAccountAllowed(request, user.id))) return reply({ error: "Research tools are restricted to authorized internal testers." }, 403);
  try {
    const body = await readLabBody(request);
    const input = parsePythonInput(body);
    if (!researchProductionReady("python", input.source)) return reply({ error: "This data source awaits server execution and market-data approval. Synthetic tests can be enabled independently." }, 503);
    let membership;
    try {
      membership = await getUserPlan();
    } catch {
      return reply({ error: "Membership access could not be verified." }, 503);
    }
    if (!pythonResearchAllowed(membership.plan, input.config.symbol))
      return reply(
        {
          error:
            "ETF history requires an active Plus, Pro or Elite membership.",
        },
        403,
      );
    const release = acquireResearchCompute();
    if (!release) return reply({ error: "Another research or Python calculation is active." }, 429);
    try {
      const result = await executeBacktest(input, request.signal, user.id);
      const id = saveResearchHistory(accountResearchScope(process.env.NEXT_PUBLIC_SUPABASE_URL!, user.id), "python", input.config.symbol + " · " + input.config.strategy, input.source === "fixture", result);
      return reply({ result, historyId: id, code: await strategyCode(input.config.strategy) });
    } finally { release(); }
  } catch (error) {
    return reply(
      {
        error:
          error instanceof Error && !/ENOENT|EACCES|JSON/.test(error.message)
            ? error.message.slice(0, 220)
            : "The backtest could not complete.",
      },
      422,
    );
  }
}
