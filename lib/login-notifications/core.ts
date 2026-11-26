import { createHmac } from "node:crypto";
import type { LoginEvent } from "./types";
export interface NotificationPolicy {
  mode: "off" | "simulated" | "live";
  environment: string;
  authorized: boolean;
  storageEnabled: boolean;
  hashSecret: string;
}
export function liveEnabled(policy: NotificationPolicy) {
  return (
    policy.mode === "live" &&
    policy.authorized &&
    policy.storageEnabled &&
    policy.hashSecret.length >= 32
  );
}
export interface VerifiedLogin {
  userId: string;
  sessionId: string;
}
export function loginEvent(
  identity: VerifiedLogin,
  secret: string,
  now: number,
): LoginEvent {
  if (
    !identity.userId ||
    !identity.sessionId ||
    secret.length < 32 ||
    !Number.isFinite(now)
  )
    throw Error("Invalid notification identity");
  const hash = (value: string) =>
    createHmac("sha256", secret).update(value).digest("hex");
  return {
    key: hash("session:" + identity.userId + ":" + identity.sessionId),
    actor: hash("actor:" + identity.userId),
    occurredAt: new Date(now).toISOString(),
  };
}
export async function captureSuccessfulLogin(
  policy: NotificationPolicy,
  verify: () => Promise<VerifiedLogin | null>,
  enqueue: (event: LoginEvent) => Promise<boolean>,
  now = Date.now(),
): Promise<"off" | "simulated" | "queued" | "ignored" | "unavailable"> {
  // No provider keys, identity lookups or durable writes unless explicitly enabled.
  if (
    !liveEnabled(policy) &&
    !(policy.mode === "simulated" && policy.environment === "development")
  )
    return "off";
  try {
    const identity = await verify();
    if (!identity) return "ignored";
    if (policy.mode === "simulated") return "simulated"; // No real identity is copied into browser fixtures.
    return (await enqueue(loginEvent(identity, policy.hashSecret, now)))
      ? "queued"
      : "ignored";
  } catch {
    return "unavailable";
  } // Notification failures never fail a successful login.
}
export function verifiedSession(
  userId: string,
  expectedUserId: string,
  token: string,
): VerifiedLogin | null {
  // Call only AFTER Auth.getUser(token) has verified this token with Supabase.
  try {
    const claims = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
    );
    return userId === expectedUserId &&
      claims.sub === userId &&
      typeof claims.session_id === "string" &&
      /^[0-9a-f-]{36}$/i.test(claims.session_id)
      ? { userId, sessionId: claims.session_id }
      : null;
  } catch {
    return null;
  }
}
