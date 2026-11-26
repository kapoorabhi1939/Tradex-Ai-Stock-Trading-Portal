import "server-only";
import { after } from "next/server";
import type { createClient } from "@/lib/supabase/server";
import { notificationPolicy } from "./config";
import { liveEnabled, captureSuccessfulLogin, verifiedSession } from "./core";
import { enqueueLogin } from "./outbox";
export function scheduleLoginNotification(
  db: Awaited<ReturnType<typeof createClient>>,
  token: string | undefined,
  expectedUserId: string | undefined,
) {
  const policy = notificationPolicy();
  if (
    !token ||
    !expectedUserId ||
    (!liveEnabled(policy) &&
      !(policy.mode === "simulated" && policy.environment === "development"))
  )
    return;
  try {
    after(async () => {
      await captureSuccessfulLogin(
        policy,
        async () => {
          const { data, error } = await db.auth.getUser(token);
          return !error && data.user
            ? verifiedSession(data.user.id, expectedUserId, token)
            : null;
        },
        enqueueLogin,
      );
    });
  } catch {
    /* A scheduling failure must never block or change successful authentication. */
  }
}
