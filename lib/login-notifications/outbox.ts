import "server-only";
import { createClient } from "@supabase/supabase-js";
import { notificationEnvironment, notificationPolicy } from "./config";
import { liveEnabled } from "./core";
import { configuredChannels, deliverLogin } from "./providers";
import type { LoginEvent, NotificationChannel } from "./types";
function client() {
  const c = notificationEnvironment();
  if (!liveEnabled(notificationPolicy()) || !c.url || !c.serviceKey)
    throw Error("Notification storage is disabled or not configured");
  return createClient(c.url, c.serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
export async function enqueueLogin(event: LoginEvent) {
  const { data, error } = await client().rpc(
    "tradex_enqueue_login_notification",
    { p_key: event.key, p_actor: event.actor, p_time: event.occurredAt },
  );
  if (error) throw Error("Notification outbox unavailable");
  return data === true;
}
export async function deliverPendingLogins() {
  if (!liveEnabled(notificationPolicy()))
    return { state: "disabled", processed: 0 };
  const config = notificationEnvironment(),
    channels = configuredChannels(config);
  if (!channels.length)
    return { state: "configuration_required", processed: 0 };
  const db = client();
  const { data, error } = await db.rpc("tradex_claim_login_notifications", {
    p_channels: channels,
  });
  if (error) throw Error("Notification outbox unavailable");
  const entries = (data ?? []) as {
    id: string;
    lease_token: string;
    event_key: string;
    actor_hash: string;
    occurred_at: string;
    channel: NotificationChannel;
  }[];
  for (const entry of entries) {
    const result = await deliverLogin(
      entry.channel,
      {
        key: entry.event_key,
        actor: entry.actor_hash,
        occurredAt: entry.occurred_at,
      },
      config,
      fetch,
    );
    const saved = await db.rpc("tradex_finish_login_notification", {
      p_id: entry.id,
      p_lease: entry.lease_token,
      p_result:
        result.state === "submitted"
          ? "submitted"
          : result.retryable
            ? "retry"
            : "failed",
      p_provider: result.state === "submitted" ? result.providerId : null,
      p_error: result.state === "failed" ? result.reason : null,
    });
    if (saved.error || saved.data !== true)
      throw Error("Notification delivery result could not be saved");
  }
  return { state: "processed", processed: entries.length };
}
