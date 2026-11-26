import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readFileSync } from "node:fs";
import {
  accountResearchScope,
  scopedResearchDirectory,
} from "../lib/agent-preview/account-scope";
import { activeWorkspaceRoute, workspaceSections } from "../lib/navigation";

test("account research isolates project/user scopes and rejects arbitrary paths", () => {
  const u = "11111111-1111-4111-8111-111111111111",
    v = "22222222-2222-4222-8222-222222222222";
  const a = accountResearchScope("https://aaaaaaaaaaaaaaaaaaaa.supabase.co", u);
  const b = accountResearchScope("https://aaaaaaaaaaaaaaaaaaaa.supabase.co", v);
  const c = accountResearchScope("https://bbbbbbbbbbbbbbbbbbbb.supabase.co", u);
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.equal(a.length, 64);
  assert.equal(
    scopedResearchDirectory("cache", a),
    path.join("cache", "accounts", a),
  );
  assert.equal(scopedResearchDirectory("cache"), "cache");
  for (const scope of ["../other", "", u])
    assert.throws(() => scopedResearchDirectory("cache", scope));
  for (const origin of [
    "http://localhost",
    "https://example.com",
    "http://aaaaaaaaaaaaaaaaaaaa.supabase.co",
  ])
    assert.throws(() => accountResearchScope(origin, u));
  assert.throws(() =>
    accountResearchScope("https://aaaaaaaaaaaaaaaaaaaa.supabase.co", "../"),
  );
});
test("workspace navigation uses the most specific route and exposes implemented tools", () => {
  for (const route of [
    "/research/agents",
    "/research/scanner",
    "/research/indices",
    "/strategies/algo",
    "/strategies",
    "/support",
    "/calls",
  ]) {
    assert.equal(activeWorkspaceRoute(route), route);
    assert.ok(
      workspaceSections.some((s) => s.items.some((i) => i.href === route)),
    );
  }
  assert.equal(activeWorkspaceRoute("/research/AAPL"), "/research");
  assert.equal(activeWorkspaceRoute("/researcher"), undefined);
});
test("normal agents derive identity server-side and preserve local/approval boundaries", () => {
  const access = readFileSync("lib/agent-preview/account-access.ts", "utf8");
  assert.match(access, /await researchUser\(\)/);
  assert.match(
    access,
    /accountResearchScope\(\s*process.env.NEXT_PUBLIC_SUPABASE_URL!,\s*user.id,?\s*\)/,
  );
  assert.match(access, /TRADEX_ACCOUNT_AGENT_LIVE_ENABLED === "true"/);
  assert.match(access, /await hasAdminRole/);
  assert.match(access, /privatePost\(request\)/);
  const handler = readFileSync("lib/agent-preview/account-handler.ts", "utf8");
  assert.match(handler, /access.scope/);
  assert.match(handler, /!\(await accountLiveAllowed\(\)\)/);
  const run = readFileSync("app/api/research/agents/run/route.ts", "utf8");
  assert.match(run, /await accountResearchAccess\(request\)/);
  assert.match(run, /accountFixtureRun\(request, access.scope\)/);
  const fixture = readFileSync("lib/agent-preview/fixture-handler.ts", "utf8");
  assert.match(
    fixture,
    /input.data !== "fixture" \|\| input.reasoning !== "mock"/,
  );
  assert.match(fixture, /scopedResearchDirectory\(researchDirectory, scope\)/);
  const local = readFileSync(
    "lib/agent-preview/local-research-server.ts",
    "utf8",
  );
  assert.match(local, /load\(\)\?\.revision !== current.revision/);
  assert.match(
    local,
    /scopedResearchDirectory\(researchDirectory, option.scope\)/,
  );
});
test("account pages require real auth and shared historical samples remain explicit", () => {
  for (const file of [
    "app/(workspace)/research/agents/page.tsx",
    "app/(workspace)/research/scanner/page.tsx",
  ])
    assert.match(readFileSync(file, "utf8"), /await requireUser\(\)/);
  const view = readFileSync("components/agent-preview/live-lab.tsx", "utf8");
  assert.match(view, /SHARED HISTORICAL RESEARCH/);
  assert.match(view, /Open historical research sample/);
  assert.match(view, /executionAllowed/);
});
