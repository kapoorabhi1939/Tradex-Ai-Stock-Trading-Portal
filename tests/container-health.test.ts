import test from "node:test";
import assert from "node:assert/strict";
import { GET, HEAD } from "../app/api/health/route";

test("container liveness is no-store and does not need provider/database configuration", async () => {
  const response = GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), { status: "ok" });
  const head = HEAD();
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("Cache-Control"), "no-store");
  assert.equal(await head.text(), "");
});
