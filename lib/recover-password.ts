import type { SupabaseClient } from "@supabase/supabase-js";
import { verificationMessage } from "./email-verification";

type RecoveryAuth = Pick<SupabaseClient["auth"], "verifyOtp" | "updateUser" | "signOut">;

// The caller supplies a fresh in-memory auth client with no existing account session.
export async function recoverPassword(auth: RecoveryAuth, email: string, token: string, password: string) {
  const { data, error } = await auth.verifyOtp({ email, token, type: "recovery" });
  if (error || !data.session || data.user?.email?.toLowerCase() !== email)
    return { error: verificationMessage(error?.code) };

  const updated = await auth.updateUser({ password });
  if (updated.error) {
    await auth.signOut({ scope: "local" });
    return { error: updated.error.code === "same_password"
      ? "Choose a different password and request a fresh recovery code."
      : "We could not save that password. Request a fresh code and try again." };
  }
  try {
    const revoked = await auth.signOut({ scope: "global" });
    return { reset: true, sessionsRevoked: !revoked.error } as const;
  } catch {
    return { reset: true, sessionsRevoked: false } as const;
  }
}
