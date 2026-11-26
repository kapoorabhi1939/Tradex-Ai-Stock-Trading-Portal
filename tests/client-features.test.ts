import test from "node:test";
import assert from "node:assert/strict";
import { seedPreview } from "../lib/demo-preview/fixtures";
import { reducePreview } from "../lib/demo-preview/model";
import { DEMO_MEMBER, ticketFields } from "../lib/demo-preview/support";
import { mayShowUpgrade, recordUpgrade } from "../lib/demo-preview/upgrade";
import { historyWithAverage } from "../lib/chart-history";
import { readFileSync } from "node:fs";

test("sample support workflow preserves ownership, priority, conversation and resolution", () => {
  let state = seedPreview();
  const original = seedPreview();
  const fields = ticketFields(
    " Chart question ",
    " Sample description about a chart. ",
    "Research",
  );
  assert.equal(fields.subject, "Chart question");
  const ticket = {
    ...state.tickets[0],
    id: "new-ticket",
    owner: DEMO_MEMBER,
    subject: fields.subject,
    status: "open" as const,
    messages: [
      {
        id: "new-message",
        author: "member" as const,
        body: fields.description,
        date: "2026-10-14T10:00:00Z",
      },
    ],
  };
  state = reducePreview(state, { type: "create-ticket", ticket });
  state = reducePreview(state, {
    type: "reply-ticket",
    id: ticket.id,
    message: {
      id: "reply",
      author: "admin",
      body: "Sample reply",
      date: "2026-10-14T11:00:00Z",
    },
  });
  assert.equal(state.tickets[0].status, "waiting");
  assert.equal(state.tickets[0].messages.length, 2);
  state = reducePreview(state, {
    type: "update-ticket",
    id: ticket.id,
    priority: "High",
    status: "resolved",
  });
  state = JSON.parse(JSON.stringify(state));
  assert.equal(state.tickets[0].status, "resolved");
  assert.equal(state.tickets[0].priority, "High");
  assert.equal(state.tickets[0].owner, DEMO_MEMBER);
  assert.ok(state.tickets.some((t) => t.owner !== DEMO_MEMBER));
  state = reducePreview(state, {
    type: "reply-ticket",
    id: ticket.id,
    message: {
      id: "followup",
      author: "member",
      body: "A follow-up",
      date: "2026-10-14T12:00:00Z",
    },
  });
  assert.equal(state.tickets[0].status, "open");
  assert.deepEqual(original, seedPreview(), "reset seed remains pristine");
  assert.throws(() => ticketFields("x", "short", "Other"));
  assert.throws(() =>
    ticketFields("Valid subject", "x".repeat(3001), "Research"),
  );
});
test("upgrade prompts are Free-only, bounded by 24 hours and three in seven days", () => {
  const now = Date.parse("2026-10-14T10:00:00Z"),
    day = 86400000;
  assert.ok(mayShowUpgrade("free", { shownAt: [] }, now));
  for (const plan of ["plus", "pro", "elite"])
    assert.equal(mayShowUpgrade(plan, { shownAt: [] }, now), false);
  const history = recordUpgrade({ shownAt: [] }, now);
  assert.equal(mayShowUpgrade("free", history, now + day - 1), false);
  assert.ok(mayShowUpgrade("free", history, now + day));
  assert.equal(
    mayShowUpgrade(
      "free",
      { shownAt: [now - 3 * day, now - 2 * day, now - day] },
      now,
    ),
    false,
  );
  assert.ok(mayShowUpgrade("free", { shownAt: [now - 8 * day] }, now));
  let state = reducePreview(seedPreview(), { type: "demo-plan", plan: "plus" });
  state = reducePreview(state, { type: "prompt-history", history });
  assert.equal(state.demoPlan, "plus");
  assert.equal(seedPreview().demoPlan, "free");
  assert.deepEqual(seedPreview().promptHistory.shownAt, []);
});
test("chart averages use supplied closes and preserve early unavailable values", () => {
  const bars = [10, 20, 30, 40].map((close, i) => ({ date: String(i), close }));
  const points = historyWithAverage(bars, 3);
  assert.deepEqual(
    points.map((p) => p.sma),
    [null, null, 20, 30],
  );
  assert.deepEqual(
    bars.map((b) => b.close),
    [10, 20, 30, 40],
  );
  assert.equal(
    historyWithAverage(bars, 20).every((p) => p.sma === null),
    true,
  );
  assert.deepEqual(historyWithAverage([], 20), []);
});
test("preview support is isolated and production route guard remains server-side", () => {
  const support = readFileSync("components/demo-support.tsx", "utf8");
  assert.ok(support.includes("DEMO_MEMBER"));
  assert.ok(
    support
      .replace(/\s+/g, " ")
      .includes("Browser storage is not secure production persistence"),
  );
  for (const path of [
    "components/demo-support.tsx",
    "components/demo-upgrade.tsx",
    "lib/demo-preview/store.ts",
    "components/charts.tsx",
  ]) {
    assert.doesNotMatch(
      readFileSync(path, "utf8"),
      /createClient\(|fetch\(|OPENAI_API_KEY|SERVICE_ROLE/,
    );
  }
  assert.ok(
    readFileSync("lib/demo-preview/route.ts", "utf8").includes("notFound()"),
  );
  assert.ok(
    readFileSync("app/globals.css", "utf8").includes(
      "prefers-reduced-motion: reduce",
    ),
  );
});
