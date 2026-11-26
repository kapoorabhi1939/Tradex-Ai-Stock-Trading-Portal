import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DailyCallCard } from "../components/daily-call-card";
import type { DailyCall } from "../lib/daily-calls";
const call: DailyCall = {
  id: "11111111-1111-4111-8111-111111111111",
  symbol: "AAPL",
  title: "AAPL continuation",
  direction: "long",
  entry_price_low: 100,
  entry_price_high: 102,
  target_price: 110,
  secondary_target_price: 115,
  stop_loss: 95,
  confidence: 0,
  notes: "<script>privateMarkup()</script>\nWait for confirmation.",
  status: "target_hit",
  published: true,
  created_at: "2026-10-07T14:00:00Z",
  updated_at: "2026-10-07T14:00:00Z",
};
test("member call card presents saved prices, status, zero confidence and safely escaped notes", () => {
  const markup = renderToStaticMarkup(createElement(DailyCallCard, { call }));
  for (const text of [
    "$100.00",
    "$102.00",
    "$110.00",
    "$115.00",
    "$95.00",
    "Target hit",
    "0% confidence",
    "Long",
    "Admin-authored",
    "updated manually",
  ])
    assert.ok(markup.includes(text), text);
  assert.match(markup, /href="\/research\/AAPL"/);
  assert.match(markup, /&lt;script&gt;/);
  assert.doesNotMatch(markup, /<script>|created_by|API key/);
});
test("short calls omit optional confidence and second target cleanly", () => {
  const markup = renderToStaticMarkup(
    createElement(DailyCallCard, {
      call: {
        ...call,
        direction: "short",
        secondary_target_price: null,
        confidence: null,
        status: "closed",
      },
    }),
  );
  assert.match(markup, />Short</);
  assert.match(markup, />Closed</);
  assert.doesNotMatch(markup, /Second target|% confidence|null|NaN/);
});
