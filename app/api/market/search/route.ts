import { internalUserAllowed } from "@/lib/internal-testing";
import { supabaseConfigured } from "@/lib/supabase/config";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { market } from "@/lib/market-data/provider";
export async function GET(request: Request) {
  if (!supabaseConfigured())
    return NextResponse.json(
      {
        error:
          "Live search is not connected in this environment. Use the simulated demo research.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !internalUserAllowed(user.id))
    return NextResponse.json(
      { error: "Sign in to search instruments." },
      { status: 401 },
    );
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 80)
    return NextResponse.json({ data: [], error: null });
  const result = await market.search(q);
  return NextResponse.json(result, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
