import test from "node:test";
import assert from "node:assert/strict";
import { seedPreview } from "../lib/demo-preview/fixtures";
import {
  memberContent,
  previewAllowed,
  reducePreview,
} from "../lib/demo-preview/model";
import { callFields } from "../lib/daily-calls";

test("local preview fixture set is populated, varied and strictly separate from real users/payments", () => {
  const state = seedPreview();
  assert.equal(state.calls.length, 10);
  assert.equal(state.insights.length, 8);
  assert.equal(state.recommendations.length, 6);
  assert.equal(state.movers.length, 6);
  assert.ok(state.calls.some((c) => !c.published));
  for (const status of ["active", "target_hit", "stop_loss_hit", "closed"])
    assert.ok(state.calls.some((c) => c.status === status));
  assert.ok(
    state.movers.some((m) => m.change > 0) &&
      state.movers.some((m) => m.change < 0),
  );
  assert.equal("users" in state, false);
  assert.equal("payments" in state, false);
  for (const call of state.calls) {
    const form = new FormData();
    for (const [key, value] of Object.entries(call)) {
      if (key === "published") {
        if (value) form.set(key, "on");
      } else if (value !== null) form.set(key, String(value));
    }
    assert.doesNotThrow(() => callFields(form));
  }
});
test("draft creation, publication, edits, status, unpublication and deletion share one member projection", () => {
  const original = seedPreview();
  const call = {
    ...original.calls[0],
    id: "new-local-call",
    title: "QA draft",
    published: false,
  };
  let state = reducePreview(original, { type: "save-call", call });
  assert.equal(
    memberContent(state).calls.some((c) => c.id === call.id),
    false,
  );
  state = reducePreview(state, {
    type: "publish-call",
    id: call.id,
    published: true,
  });
  assert.equal(
    memberContent(state).calls.find((c) => c.id === call.id)?.title,
    "QA draft",
  );
  state = reducePreview(state, {
    type: "save-call",
    call: { ...state.calls[0], title: "Edited draft" },
  });
  state = reducePreview(state, {
    type: "status-call",
    id: call.id,
    status: "target_hit",
  });
  assert.equal(
    memberContent(state).calls.find((c) => c.id === call.id)?.status,
    "target_hit",
  );
  assert.equal(
    memberContent(state).calls.find((c) => c.id === call.id)?.title,
    "Edited draft",
  );
  state = JSON.parse(JSON.stringify(state));
  assert.equal(
    memberContent(state).calls.find((c) => c.id === call.id)?.status,
    "target_hit",
  );
  state = reducePreview(state, {
    type: "publish-call",
    id: call.id,
    published: false,
  });
  assert.equal(
    memberContent(state).calls.some((c) => c.id === call.id),
    false,
  );
  state = reducePreview(state, { type: "delete-call", id: call.id });
  assert.equal(
    state.calls.some((c) => c.id === call.id),
    false,
  );
  assert.deepEqual(
    original,
    seedPreview(),
    "edits do not mutate pristine seed",
  );
});
test("insight publication and recommendation order/visibility drive member content", () => {
  let state = seedPreview();
  const insight = {
    ...state.insights[0],
    id: "local-insight",
    title: "New sample insight",
    published: false,
  };
  state = reducePreview(state, { type: "save-insight", insight });
  assert.equal(
    memberContent(state).insights.some((i) => i.id === insight.id),
    false,
  );
  state = reducePreview(state, {
    type: "publish-insight",
    id: insight.id,
    published: true,
  });
  state = reducePreview(state, {
    type: "save-insight",
    insight: { ...insight, title: "Edited sample insight", published: true },
  });
  assert.equal(
    memberContent(state).insights.find((i) => i.id === insight.id)?.title,
    "Edited sample insight",
  );
  state = reducePreview(state, {
    type: "publish-insight",
    id: insight.id,
    published: false,
  });
  assert.equal(
    memberContent(state).insights.some((i) => i.id === insight.id),
    false,
  );
  state = reducePreview(state, {
    type: "move-recommendation",
    id: "rec-msft",
    offset: -1,
  });
  assert.equal(memberContent(state).recommendations[0].symbol, "MSFT");
  state = reducePreview(state, {
    type: "publish-recommendation",
    id: "rec-msft",
    published: false,
  });
  assert.equal(
    memberContent(state).recommendations.some((r) => r.symbol === "MSFT"),
    false,
  );
  assert.deepEqual(
    reducePreview(state, {
      type: "move-recommendation",
      id: "absent",
      offset: 1,
    }),
    state,
  );
  assert.equal(seedPreview().recommendations[0].symbol, "AAPL");
});
test("preview guard admits only local development and rejects all production/test hosts", () => {
  for (const host of ["127.0.0.1:3000", "localhost:3000", "[::1]:3000"]) {
    assert.equal(previewAllowed("development", host), true);
    assert.equal(previewAllowed("production", host), false);
    assert.equal(previewAllowed("test", host), false);
  }
  for (const host of [
    null,
    "example.com",
    "localhost.evil:3000",
    "127.0.0.1.evil:3000",
    "https://localhost:3000",
  ])
    assert.equal(previewAllowed("development", host), false);
});
