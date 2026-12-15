import { NextResponse } from "next/server";
import { readLabBody } from "@/lib/agent-preview/http";
import {
  researchUser,
  privatePost,
  researchProductionReady,
  privateHeaders,
  researchToolAccountAllowed,
} from "@/lib/research-access";
import { parseIndexInput } from "@/lib/index-forecast/contracts";
import { buildIndexForecast } from "@/lib/index-forecast/server";
import { getUserPlan } from "@/lib/membership/server";
import { indexResearchAllowed } from "@/lib/research-entitlements";
import { accountResearchScope } from "@/lib/agent-preview/account-scope";
import { saveResearchHistory } from "@/lib/research-storage";
import { acquireResearchCompute } from "@/lib/research-compute";

export async function POST(request: Request) {
  if (!privatePost(request))
    return NextResponse.json(
      { error: "Request origin was rejected." },
      { status: 403, headers: privateHeaders },
    );
  const user = await researchUser();
  if (!user)
    return NextResponse.json(
      { error: "Sign in to forecast an index." },
      { status: 401, headers: privateHeaders },
    );
  if (!(await researchToolAccountAllowed(request, user.id)))
    return NextResponse.json(
      {
        error:
          "Research tools are restricted to authorized internal testers.",
      },
      { status: 403, headers: privateHeaders },
    );
  try {
    const membership = await getUserPlan();
    if (!indexResearchAllowed(membership.plan))
      return NextResponse.json(
        {
          error:
            "ETF and index research requires an active Plus, Pro or Elite membership.",
        },
        { status: 403, headers: privateHeaders },
      );
  } catch {
    return NextResponse.json(
      { error: "Membership access could not be verified." },
      { status: 503, headers: privateHeaders },
    );
  }
  try {
    const input = parseIndexInput(await readLabBody(request));
    if (!researchProductionReady("index", input.source)) return NextResponse.json({ error: "This source requires execution and commercial market-data approval. Choose the synthetic simulation when enabled." }, { status: 503, headers: privateHeaders });
    if (input.review)
      return NextResponse.json(
        {
          error:
            "Metered agent review currently requires the authorized local Research Lab.",
        },
        { status: 403, headers: privateHeaders },
      );
    const release = acquireResearchCompute();
    if (!release) return NextResponse.json({ error: "Another research or Python calculation is active." }, { status: 429, headers: privateHeaders });
    try {
      const result = await buildIndexForecast(input);
      saveResearchHistory(accountResearchScope(process.env.NEXT_PUBLIC_SUPABASE_URL!, user.id), "index", input.index + " · " + input.mode, input.source === "fixture", result);
      return NextResponse.json(result, { headers: privateHeaders });
    } finally { release(); }
  } catch {
    return NextResponse.json(
      { error: "Choose valid index settings." },
      { status: 400, headers: privateHeaders },
    );
  }
}
