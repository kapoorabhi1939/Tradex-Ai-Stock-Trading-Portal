import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import type { ChildProcess } from "node:child_process";
import { qaIds } from "./local-database";

async function unusedPort() {
  const listener = createServer();
  await new Promise<void>((done) => listener.listen(0, "127.0.0.1", done));
  const address = listener.address();
  assert.ok(address && typeof address === "object");
  await new Promise<void>((done, reject) =>
    listener.close((error) => (error ? reject(error) : done())),
  );
  return address.port;
}
async function stop(child: ChildProcess) {
  if (child.exitCode !== null) return;
  await new Promise<void>((done) => {
    child.once("exit", () => done());
    child.kill();
  });
}

test("isolated HTTP harness applies six migrations and keeps privileged RPCs denied", async () => {
  const port = await unusedPort();
  const base = "http://127.0.0.1:" + port;
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "scripts/local-qa-service.mjs"],
    {
      env: {
        ...process.env,
        NODE_ENV: "development",
        TRADEX_QA_RUNTIME: "loopback",
        TRADEX_QA_PORT: String(port),
        TRADEX_QA_INCLUDE_HARDENING: "true",
        TRADEX_QA_MISSING_SCHEMA: "false",
      },
      windowsHide: true,
      stdio: "ignore",
    },
  );
  try {
    let health: Record<string, unknown> | null = null;
    for (let i = 0; i < 100; i++) {
      assert.equal(child.exitCode, null, "Owned fixture service stays running");
      try {
        const response = await fetch(base + "/health");
        if (response.ok) {
          health = await response.json();
          break;
        }
      } catch {}
      await new Promise((done) => setTimeout(done, 200));
    }
    assert.ok(health, "Owned fixture service is ready");
    assert.equal(health.migrations, 6);
    assert.equal(health.hardening, true);
    assert.equal(health.simulatedAuth, true);

    const login = await fetch(base + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "member@local.test" }),
    });
    assert.equal(login.status, 200);
    const session = await login.json();
    assert.ok(typeof session.access_token === "string");
    const headers = {
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
    };
    const rpc = async (name: string, body: Record<string, unknown>) =>
      fetch(base + "/rest/v1/rpc/" + name, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
    for (const [name, args] of [
      ["claim_ai_generation", { requested_symbol: "AAPL", requested_provider: "openai" }],
      ["tradex_ai_budget_status", { target_user: qaIds.member }],
      ["tradex_ai_reserve", {
        target_user: qaIds.member,
        request_id: "55555555-5555-4555-8555-555555555555",
        requested_symbol: "AAPL",
        requested_provider: "openai",
        requested_model: "isolated-model",
        snapshot_at: new Date().toISOString(),
        development_override: false,
      }],
    ] as const) {
      const response = await rpc(name, args);
      assert.equal(response.status, 403, name + " remains restricted");
      assert.equal((await response.json()).code, "42501");
    }
    const anonymous = await fetch(base + "/rest/v1/rpc/tradex_ai_budget_status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_user: qaIds.member }),
    });
    assert.equal(anonymous.status, 403);

    const [a, b, signature] = session.access_token.split(".");
    const forged = a + "." + Buffer.from(JSON.stringify({
      ...JSON.parse(Buffer.from(b, "base64url").toString()),
      role: "service_role",
    })).toString("base64url") + "." + signature;
    const forgedIdentity = await fetch(base + "/auth/v1/user", {
      headers: { Authorization: "Bearer " + forged },
    });
    assert.equal(forgedIdentity.status, 401);

    const profile = await fetch(base + "/rest/v1/profiles?on_conflict=id", {
      method: "POST",
      headers: { ...headers, Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ id: qaIds.member, display_name: "Isolated QA profile" }),
    });
    assert.equal(profile.status, 201);
    assert.equal((await profile.json())[0].display_name, "Isolated QA profile");

    for (let i = 0; i < 2; i++) {
      const watchlist = await fetch(base + "/rest/v1/watchlists?on_conflict=user_id,name", {
        method: "POST",
        headers: {
          ...headers,
          Prefer: "resolution=merge-duplicates",
          Accept: "application/vnd.pgrst.object+json",
        },
        body: JSON.stringify({ user_id: qaIds.member, name: "My watchlist" }),
      });
      assert.equal(watchlist.status, 201);
      assert.ok(typeof (await watchlist.json()).id === "string");
    }
    const rules = await fetch(base + "/rest/v1/alert_rules", {
      method: "POST",
      headers,
      body: JSON.stringify(["AAPL", "MSFT"].map((ticker) => ({
        user_id: qaIds.member, ticker, condition_type: "price_above", threshold: 100,
      }))),
    });
    assert.equal(rules.status, 201);
    assert.equal((await rules.json()).length, 2);
    const count = await fetch(base + "/rest/v1/alert_rules?select=id&user_id=eq." + qaIds.member, {
      method: "HEAD",
      headers: { ...headers, Prefer: "count=exact" },
    });
    assert.equal(count.status, 200);
    assert.equal(count.headers.get("content-range"), "*/2");
  } finally {
    await stop(child);
  }
});

test("isolated QA service cannot start in production even with loopback opt-in", async () => {
  const child = spawn(process.execPath, ["--import", "tsx", "scripts/local-qa-service.mjs"], {
    env: { ...process.env, NODE_ENV: "production", TRADEX_QA_RUNTIME: "loopback" },
    windowsHide: true,
    stdio: "ignore",
  });
  const code = await new Promise<number | null>((done) => child.once("exit", done));
  assert.notEqual(code, 0);
});
