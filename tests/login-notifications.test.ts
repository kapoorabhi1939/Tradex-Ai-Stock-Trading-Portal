import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  captureSuccessfulLogin,
  loginEvent,
  liveEnabled,
  verifiedSession,
  type NotificationPolicy,
} from "../lib/login-notifications/core";
import {
  configuredChannels,
  deliverLogin,
  type ProviderSettings,
} from "../lib/login-notifications/providers";
import { seedPreview } from "../lib/demo-preview/fixtures";
import { reducePreview } from "../lib/demo-preview/model";
import {
  simulateLoginEvent,
  isDemoLoginEvent,
  maySimulateLogin,
} from "../lib/demo-preview/login-events";
import { demoHref, demoSection } from "../lib/demo-preview/navigation";

const policy: NotificationPolicy = {
  mode: "live",
  environment: "production",
  authorized: true,
  storageEnabled: true,
  hashSecret: "test-hmac-secret-that-is-long-enough",
};
const identity = {
  userId: "verified-user",
  sessionId: "00000000-0000-0000-0000-000000000001",
};
const settings: ProviderSettings = {
  resendKey: "unit-key",
  emailFrom: "sender@example.test",
  emailTo: "admin@example.test",
  whatsappToken: "unit-token",
  whatsappPhoneId: "123456",
  whatsappRecipient: "15555555555",
  whatsappVersion: "v99.0",
  whatsappTemplate: "login_notice",
  whatsappLanguage: "en_US",
};
test("real login capture is explicitly gated, server-verified, nonblocking and session-idempotent", async () => {
  let verified = 0,
    enqueued = 0;
  const verify = async () => {
    verified++;
    return identity;
  };
  const enqueue = async () => {
    enqueued++;
    return true;
  };
  for (const change of [
    { mode: "off" as const },
    { authorized: false },
    { storageEnabled: false },
    { hashSecret: "short" },
  ]) {
    assert.equal(liveEnabled({ ...policy, ...change }), false);
    assert.equal(
      await captureSuccessfulLogin({ ...policy, ...change }, verify, enqueue),
      "off",
    );
  }
  assert.equal(verified, 0);
  assert.equal(enqueued, 0);
  assert.equal(
    await captureSuccessfulLogin(policy, async () => null, enqueue),
    "ignored",
  );
  assert.equal(await captureSuccessfulLogin(policy, verify, enqueue), "queued");
  assert.equal(
    await captureSuccessfulLogin(
      policy,
      async () => {
        throw Error("private auth failure");
      },
      enqueue,
    ),
    "unavailable",
  );
  assert.equal(
    await captureSuccessfulLogin(policy, verify, async () => {
      throw Error("private database failure");
    }),
    "unavailable",
  );
  const a = loginEvent(identity, policy.hashSecret, 1000),
    b = loginEvent(identity, policy.hashSecret, 2000);
  assert.equal(a.key, b.key);
  assert.equal(a.actor, b.actor);
  assert.notEqual(
    a.key,
    loginEvent(
      { ...identity, sessionId: "new-session" },
      policy.hashSecret,
      1000,
    ).key,
  );
  assert.doesNotMatch(JSON.stringify(a), /verified-user|00000000|@/);
  assert.equal(
    await captureSuccessfulLogin(
      { ...policy, mode: "simulated" },
      verify,
      enqueue,
    ),
    "off",
    "simulation cannot run in production",
  );
  const before = enqueued;
  assert.equal(
    await captureSuccessfulLogin(
      { ...policy, mode: "simulated", environment: "development" },
      verify,
      enqueue,
    ),
    "simulated",
  );
  assert.equal(enqueued, before);
});
test("verified session claims must match the Auth-verified identity, never submitted form values", () => {
  const token =
    "header." +
    Buffer.from(
      JSON.stringify({ sub: identity.userId, session_id: identity.sessionId }),
    ).toString("base64url") +
    ".signature";
  assert.deepEqual(
    verifiedSession(identity.userId, identity.userId, token),
    identity,
  );
  assert.equal(verifiedSession("forged-user", identity.userId, token), null);
  assert.equal(verifiedSession(identity.userId, "forged-user", token), null);
  assert.equal(verifiedSession(identity.userId, identity.userId, "bad"), null);
  const action = readFileSync("app/actions/auth.ts", "utf8");
  assert.equal(
    (action.match(/scheduleLoginNotification\(db/g) ?? []).length,
    1,
  );
  assert.ok(
    action.indexOf("scheduleLoginNotification(db") >
      action.indexOf("if (error)"),
  );
  for (const path of [
    "proxy.ts",
    "app/(workspace)/layout.tsx",
    "app/admin/layout.tsx",
  ])
    assert.doesNotMatch(
      readFileSync(path, "utf8"),
      /scheduleLoginNotification/,
    );
});
test("provider adapters send minimal payloads through injected transport and never call accepted delivery Sent", async () => {
  const event = loginEvent(identity, policy.hashSecret, Date.now());
  const captured: { url: string; init: RequestInit }[] = [];
  const mock: typeof fetch = async (input, init) => {
    captured.push({ url: String(input), init: init! });
    return Response.json(
      captured.length === 1
        ? { id: "email-id" }
        : { messages: [{ id: "whatsapp-id" }] },
    );
  };
  assert.deepEqual(configuredChannels(settings), ["email", "whatsapp"]);
  assert.equal(
    (await deliverLogin("email", event, settings, mock)).state,
    "submitted",
  );
  assert.equal(
    (await deliverLogin("whatsapp", event, settings, mock)).state,
    "submitted",
  );
  assert.equal(captured[0].url, "https://api.resend.com/emails");
  assert.equal(
    (captured[0].init.headers as Record<string, string>)["Idempotency-Key"],
    "tradex-login-" + event.key,
  );
  const wa = JSON.parse(String(captured[1].init.body));
  assert.equal(wa.type, "template");
  assert.equal(wa.template.name, "login_notice");
  assert.doesNotMatch(
    String(captured[0].init.body),
    /verified-user|session_id|password|unit-key|unit-token/,
  );
  for (const channel of ["email", "whatsapp"] as const) {
    const limited = await deliverLogin(
      channel,
      event,
      settings,
      async () => new Response("", { status: 429 }),
    );
    assert.equal(limited.retryable, true);
    const invalid = await deliverLogin(
      channel,
      event,
      settings,
      async () => new Response("", { status: 401 }),
    );
    assert.equal(invalid.retryable, false);
    const ambiguous = await deliverLogin(channel, event, settings, async () => {
      throw Error("timeout");
    });
    assert.equal(ambiguous.retryable, channel === "email");
    const unavailable = await deliverLogin(
      channel,
      event,
      settings,
      async () => new Response("", { status: 503 }),
    );
    assert.equal(unavailable.retryable, channel === "email");
  }
  let calls = 0;
  await deliverLogin(
    "email",
    event,
    { ...settings, resendKey: "" },
    async () => {
      calls++;
      return Response.json({});
    },
  );
  assert.equal(calls, 0);
});
test("unified demo routes, local notification simulation, bounded history and reset reuse one store", () => {
  assert.equal(demoHref("admin", "calls"), "/demo?mode=admin&section=calls");
  for (const section of ["users", "payments", "notifications"])
    assert.equal(demoSection("member", section), "overview");
  assert.equal(demoSection("member", "//outside"), "overview");
  let state = seedPreview();
  const event = simulateLoginEvent("local-event", Date.now());
  assert.equal(isDemoLoginEvent(event), true);
  assert.equal(isDemoLoginEvent({ ...event, email: "Sent" }), false);
  state = reducePreview(state, { type: "simulate-login", event });
  assert.equal(
    maySimulateLogin(state.loginEvents, Date.parse(event.time)),
    false,
  );
  assert.equal(
    maySimulateLogin(state.loginEvents, Date.parse(event.time) + 5000),
    true,
  );
  assert.equal(state.loginEvents.length, 3);
  state = JSON.parse(JSON.stringify(state));
  assert.equal(state.loginEvents[0].email, "Simulated");
  assert.equal(seedPreview().loginEvents.length, 2);
  assert.deepEqual(seedPreview().promptHistory.shownAt, []);
  for (let i = 0; i < 60; i++)
    state = reducePreview(state, {
      type: "simulate-login",
      event: { ...event, id: String(i) },
    });
  assert.equal(state.loginEvents.length, 50);
});
