import { NextResponse } from "next/server";
import { readLabBody } from "@/lib/agent-preview/http";
import {
  researchUser,
  privatePost,
  researchProductionReady,
  privateHeaders,
} from "@/lib/research-access";
import { parseIndexInput } from "@/lib/index-forecast/contracts";
import { buildIndexForecast } from "@/lib/index-forecast/server";
import { getUserPlan } from "@/lib/membership/server";
import { indexResearchAllowed } from "@/lib/research-entitlements";

export async function POST(request: Request) {
  if (!privatePost(request))
    return NextResponse.json(
      { error: "Request origin was rejected." },
      { status: 403, headers: privateHeaders },
    );
  if (!(await researchUser()))
    return NextResponse.json(
      { error: "Sign in to forecast an index." },
      { status: 401, headers: privateHeaders },
    );
  if (!researchProductionReady("index"))
    return NextResponse.json(
      {
        error:
          "Index forecasting awaits deployment and market-display approval.",
      },
      { status: 503, headers: privateHeaders },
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
    if (input.review)
      return NextResponse.json(
        {
          error:
            "Metered agent review currently requires the authorized local Research Lab.",
        },
        { status: 403, headers: privateHeaders },
      );
    return NextResponse.json(await buildIndexForecast(input), {
      headers: privateHeaders,
    });
  } catch {
    return NextResponse.json(
      { error: "Choose valid index settings." },
      { status: 400, headers: privateHeaders },
    );
  }
}
