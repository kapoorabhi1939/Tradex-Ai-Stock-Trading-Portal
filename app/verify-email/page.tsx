import Link from "next/link";
import { sendSignupCode, verifySignupCode } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { EmailAuthCard } from "@/components/email-auth-card";
import { EmailCodeField } from "@/components/email-code-field";
import { EmailResendForm } from "@/components/email-resend-form";
import { emailFlow } from "@/lib/email-flow.server";
import { EMAIL_REQUEST_ACCEPTED, maskEmail, otpLength } from "@/lib/email-verification";
import { internalTesting } from "@/lib/internal-testing";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata = { title: "Verify your email", robots: { index: false } };

export default async function VerifyEmail() {
  const pending = (await emailFlow("signup")).read();
  return (
    <EmailAuthCard title="Verify your email">
      {internalTesting() || !supabaseConfigured() ? <p>Email verification is unavailable here.</p> : pending ? (
        <>
          <p>Enter the code sent to <strong>{maskEmail(pending.email)}</strong>.</p>
          <p className="muted" role="status">{EMAIL_REQUEST_ACCEPTED}</p>
          <ActionForm action={verifySignupCode} label="Verify email" pendingLabel="Verifying…" className="signup-form">
            <EmailCodeField length={otpLength(process.env.TRADEX_AUTH_OTP_LENGTH)} />
          </ActionForm>
          <div className="email-auth-actions">
            <EmailResendForm action={sendSignupCode} resendAt={pending.resendAt} />
            <Link href="/signup" className="text-link">Use a different email</Link>
          </div>
        </>
      ) : (
        <>
          <p>Enter the email you used to register. We’ll request a fresh verification code for that account.</p>
          <ActionForm action={sendSignupCode} label="Send verification code" className="signup-form">
            <label>Email address<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
          </ActionForm>
          <Link href="/signup" className="text-link">Create an account</Link>
        </>
      )}
    </EmailAuthCard>
  );
}
