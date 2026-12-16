export const EMAIL_RESEND_SECONDS = 60;
export const EMAIL_FLOW_SECONDS = 30 * 60;
export const EMAIL_REQUEST_ACCEPTED =
  "If this email can receive a code, it should arrive shortly. Check your spam folder too.";

export function authEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : null;
}

export function otpLength(configured: string | undefined) {
  return /^[6-9]$|^10$/.test(configured ?? "") ? Number(configured) : 8;
}

export function validOtp(value: unknown, length: number) {
  return typeof value === "string" && value.length === length && /^\d+$/.test(value);
}

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  return `${Array.from(local)[0]}•••@${domain}`;
}

export function newPasswordError(password: unknown, confirmation: unknown) {
  if (typeof password !== "string" || password.length < 8)
    return "Use at least 8 characters for your password.";
  if (new TextEncoder().encode(password).length > 72)
    return "Your password must be at most 72 bytes. Non-ASCII characters can use multiple bytes each.";
  if (confirmation !== password) return "Passwords do not match.";
  return null;
}

export function verificationMessage(code: string | undefined) {
  if (code === "otp_expired") return "That code is incorrect, expired, or already used. Check the latest email or request a new code.";
  if (code === "over_request_rate_limit") return "Too many attempts. Wait a minute before trying again.";
  return "We could not verify that code. Check the latest email or try again shortly.";
}
