import { clearRecoveryEmail, resetPassword, sendRecoveryCode } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { EmailAuthCard } from "@/components/email-auth-card";
import { EmailCodeField } from "@/components/email-code-field";
import { EmailResendForm } from "@/components/email-resend-form";
import { RecoveryPasswordFields } from "@/components/recovery-password-fields";
import { emailFlow } from "@/lib/email-flow.server";
import { EMAIL_REQUEST_ACCEPTED, maskEmail, otpLength } from "@/lib/email-verification";
import { internalTesting } from "@/lib/internal-testing";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata = { title: "Reset your password", robots: { index: false } };

export default async function ForgotPassword() {
  const pending = (await emailFlow("recovery")).read();
  return (
    <EmailAuthCard title="Reset your password">
      {internalTesting() || !supabaseConfigured() ? <p>Password recovery is unavailable here.</p> : pending ? (
        <>
          <p>Enter the recovery code for <strong>{maskEmail(pending.email)}</strong>, then choose a new password.</p>
          <p className="muted" role="status">{EMAIL_REQUEST_ACCEPTED}</p>
          <ActionForm action={resetPassword} label="Verify code and reset password" pendingLabel="Resetting password…" className="signup-form">
            <EmailCodeField length={otpLength(process.env.TRADEX_AUTH_OTP_LENGTH)} />
            <RecoveryPasswordFields />
          </ActionForm>
          <div className="email-auth-actions">
            <EmailResendForm action={sendRecoveryCode} resendAt={pending.resendAt} />
            <form action={clearRecoveryEmail}><button className="button secondary">Use a different email</button></form>
          </div>
        </>
      ) : (
        <>
          <p>Request a one-time recovery code for your TradeX account.</p>
          <ActionForm action={sendRecoveryCode} label="Send recovery code" pendingLabel="Requesting code…" className="signup-form">
            <label>Email address<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
          </ActionForm>
        </>
      )}
    </EmailAuthCard>
  );
}
