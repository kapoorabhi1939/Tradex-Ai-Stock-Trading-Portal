"use server";
import { internalTesting, internalUserAllowed } from "@/lib/internal-testing";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";
import { validateSignup } from "@/lib/signup";
import { hasAdminRole } from "@/lib/admin";
import { loginDestination } from "@/lib/validation";
import { scheduleLoginNotification } from "@/lib/login-notifications/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { emailFlow, type EmailFlow } from "@/lib/email-flow.server";
import { authEmail, newPasswordError, otpLength, validOtp, verificationMessage } from "@/lib/email-verification";
import { recoverPassword } from "@/lib/recover-password";

export type FormState = { error?: string; success?: string };

async function ensureProfile(
  db: Awaited<ReturnType<typeof createClient>>,
  id: string,
  displayName: string,
) {
  await db
    .from("profiles")
    .upsert(
      { id, display_name: displayName.slice(0, 60) },
      { onConflict: "id", ignoreDuplicates: true },
    );
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured())
    return {
      error:
        "Account access is unavailable. Please contact your workspace administrator.",
    };
  const email = form.get("email");
  const password = form.get("password");
  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    email.length > 254 ||
    typeof password !== "string" ||
    !password ||
    password.length > 256
  )
    return { error: "Enter a valid email address and password." };
  let destination = "/dashboard";
  try {
    const db = await createClient();
    const { data, error } = await db.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error)
      return {
        error:
          error.code === "email_not_confirmed"
            ? "Confirm your email before signing in."
            : "Sign-in failed. Check your email and password, or try again shortly.",
      };
    if (data.user && !internalUserAllowed(data.user.id)) {
      await db.auth.signOut({ scope: "local" });
      return {
        error:
          "This internal testing environment is restricted to approved accounts.",
      };
    }
    if (data.user) {
      const displayName =
        typeof data.user.user_metadata?.display_name === "string"
          ? data.user.user_metadata.display_name.trim()
          : "";
      await ensureProfile(db, data.user.id, displayName);
    }
    destination = loginDestination(form.get("next"), await hasAdminRole(db));
    scheduleLoginNotification(db, data.session?.access_token, data.user?.id);
  } catch {
    return {
      error: "Unable to reach authentication. Please try again shortly.",
    };
  }
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  if (internalTesting())
    return {
      error:
        "Registration is restricted for internal testing. Request an individual account from the workspace administrator.",
    };
  if (!supabaseConfigured())
    return {
      error:
        "Account creation is unavailable. Please contact your workspace administrator.",
    };
  const validated = validateSignup(form);
  if ("error" in validated) return { error: validated.error };

  let needsVerification = true;
  try {
    const db = await createClient();
    const { data, error } = await db.auth.signUp({
      email: validated.data.email,
      password: validated.data.password,
      options: { data: { display_name: validated.data.name } },
    });
    if (error && !["user_already_exists", "email_exists", "over_email_send_rate_limit", "over_request_rate_limit"].includes(error.code ?? ""))
      return {
        error:
          error.code === "weak_password"
            ? "Use a stronger password with at least 8 characters."
            : "Account creation failed. Check your details or try again shortly.",
      };
    if (data.session && data.user) {
      await ensureProfile(db, data.user.id, validated.data.name);
      (await emailFlow("signup")).clear();
      needsVerification = false;
      revalidatePath("/", "layout");
    } else {
      const flow = await emailFlow("signup");
      flow.set(validated.data.email);
    }
  } catch {
    return {
      error: "Unable to reach account services. Please try again shortly.",
    };
  }
  if (needsVerification) redirect("/verify-email");
  redirect("/dashboard");
}

function emailActionsAvailable() {
  return supabaseConfigured() && !internalTesting();
}

async function sendEmailCode(kind: EmailFlow, form: FormData) {
  if (!emailActionsAvailable()) return { error: "Email verification is unavailable here." };
  const flow = await emailFlow(kind);
  const pending = flow.read();
  const email = authEmail(form.get("email") ?? pending?.email);
  if (!email) return { error: "Enter a valid email address." };
  if (pending?.email === email && pending.resendAt > Date.now())
    return { error: "Wait for the countdown before requesting another code." };
  try {
    const db = await createClient();
    // Supabase applies recipient/IP limits. Keep responses identical for known
    // and unknown accounts, including provider errors returned for one address.
    if (kind === "signup") await db.auth.resend({ type: "signup", email });
    else await db.auth.resetPasswordForEmail(email);
    flow.set(email);
    return {};
  } catch {
    return { error: "Unable to reach account services. Please try again shortly." };
  }
}

export async function sendSignupCode(_: FormState, form: FormData): Promise<FormState> {
  const result = await sendEmailCode("signup", form);
  if (result.error) return result;
  redirect("/verify-email");
}

export async function sendRecoveryCode(_: FormState, form: FormData): Promise<FormState> {
  const result = await sendEmailCode("recovery", form);
  if (result.error) return result;
  redirect("/forgot-password");
}

export async function clearRecoveryEmail(): Promise<void> {
  (await emailFlow("recovery")).clear();
  redirect("/forgot-password");
}

export async function verifySignupCode(_: FormState, form: FormData): Promise<FormState> {
  if (!emailActionsAvailable()) return { error: "Email verification is unavailable here." };
  const flow = await emailFlow("signup");
  const pending = flow.read();
  if (!pending) return { error: "This verification window ended. Request a fresh code to continue." };
  const token = form.get("token");
  const length = otpLength(process.env.TRADEX_AUTH_OTP_LENGTH);
  if (typeof token !== "string" || !validOtp(token, length))
    return { error: `Enter the ${length}-digit code from your email.` };
  try {
    const db = await createClient();
    const { data, error } = await db.auth.verifyOtp({ email: pending.email, token, type: "email" });
    if (error || !data.session || !data.user) return { error: verificationMessage(error?.code) };
    const displayName = data.user.user_metadata?.display_name;
    await ensureProfile(db, data.user.id, typeof displayName === "string" ? displayName.trim() : "");
    flow.clear();
  } catch {
    return { error: "Unable to reach account services. Please try again shortly." };
  }
  revalidatePath("/", "layout");
  redirect("/dashboard?verified=1");
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!emailActionsAvailable()) return { error: "Password recovery is unavailable here." };
  const flow = await emailFlow("recovery");
  const pending = flow.read();
  if (!pending) return { error: "This recovery window ended. Request a fresh code to continue." };
  const token = form.get("token");
  const length = otpLength(process.env.TRADEX_AUTH_OTP_LENGTH);
  if (typeof token !== "string" || !validOtp(token, length))
    return { error: `Enter the ${length}-digit recovery code.` };
  const password = form.get("password");
  const passwordError = newPasswordError(password, form.get("confirm_password"));
  if (passwordError || typeof password !== "string")
    return { error: passwordError ?? "Enter a valid password." };
  let sessionsRevoked: boolean;
  try {
    const db = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const outcome = await recoverPassword(db.auth, pending.email, token, password);
    if (outcome.error) return { error: outcome.error };
    sessionsRevoked = outcome.sessionsRevoked ?? false;
    flow.clear();
  } catch {
    return { error: "Unable to finish password recovery. Try signing in or request a new code." };
  }
  // Keep the success outcome if clearing a prior browser session fails after
  // the password has already changed. Leave unrelated accounts signed in.
  try {
    const workspace = await createClient();
    const { data } = await workspace.auth.getClaims();
    if (data?.claims.email === pending.email) await workspace.auth.signOut({ scope: "local" });
  } catch {}
  revalidatePath("/", "layout");
  redirect(sessionsRevoked ? "/login?reset=1" : "/login?reset=review");
}

export async function signOut(_: FormState): Promise<FormState> {
  void _;
  const db = await createClient();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) return { error: "Unable to sign out. Please try again." };
  revalidatePath("/", "layout");
  redirect("/login?signedOut=1");
}
