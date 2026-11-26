import {
  privateHeaders,
  privatePost,
  researchUser,
  researchProductionReady,
} from "@/lib/research-access";
import { readLabBody } from "@/lib/agent-preview/http";
import { executeBacktest, strategyCode } from "@/lib/python-lab/server";
import { parsePythonInput } from "@/lib/python-lab/contracts";
import { getUserPlan } from "@/lib/membership/server";
import { pythonResearchAllowed } from "@/lib/research-entitlements";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const reply = (value: unknown, status = 200) =>
    Response.json(value, { status, headers: privateHeaders });
  if (!privatePost(request))
    return reply({ error: "Request origin rejected." }, 403);
  const user = await researchUser();
  if (!user)
    return reply({ error: "Sign in to use the Python Strategy Lab." }, 401);
  if (!researchProductionReady("python"))
    return reply(
      {
        error: "Python Strategy Lab awaits server and market-display approval.",
      },
      503,
    );
  try {
    const body = await readLabBody(request);
    const input = parsePythonInput(body);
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
    const result = await executeBacktest(input, request.signal, user.id);
    return reply({ result, code: await strategyCode(input.config.strategy) });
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
