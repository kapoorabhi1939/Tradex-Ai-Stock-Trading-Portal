import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { authEmail, maskEmail, newPasswordError, otpLength, validOtp, verificationMessage } from "../lib/email-verification";
import { recoverPassword } from "../lib/recover-password";

test("email flow normalizes validated addresses and masks the local part", () => {
  assert.equal(authEmail("  Reader+Test@Example.org  "), "reader+test@example.org");
  assert.equal(authEmail("reader@example.org\nadmin@example.org"), null);
  assert.equal(authEmail("not an address"), null);
  assert.equal(maskEmail("reader+test@example.org"), "r•••@example.org");
});

test("OTP length and reset-password requirements validate on the server", () => {
  assert.equal(otpLength("6"), 6);
  assert.equal(otpLength("8"), 8);
  assert.equal(otpLength("1000"), otpLength(undefined));
  assert.equal(validOtp("01234567", 8), true);
  assert.equal(validOtp("0123456 ", 8), false);
  assert.equal(validOtp("123456", 8), false);
  assert.match(newPasswordError("small", "small") ?? "", /at least/);
  assert.match(newPasswordError("ü".repeat(37), "ü".repeat(37)) ?? "", /72 bytes/);
  assert.match(newPasswordError("valid-fixture", "different") ?? "", /do not match/);
  assert.equal(newPasswordError("valid-fixture", "valid-fixture"), null);
});

function recoveryFixture({ verificationError, returnedEmail = "reader@example.org", revocationError = false }: {
  verificationError?: string;
  returnedEmail?: string;
  revocationError?: boolean;
} = {}) {
  const calls: string[] = [];
  let consumed = false;
  const error = (code: string) => Object.assign(new Error(code), { code, status: 400, __isAuthError: true });
  const auth = {
    async verifyOtp(params: { type: string }) {
      calls.push(`verify:${params.type}`);
      if (verificationError || consumed)
        return { data: { user: null, session: null }, error: error(verificationError ?? "otp_expired") };
      consumed = true;
      return { data: { user: { email: returnedEmail }, session: {} }, error: null };
    },
    async updateUser() { calls.push("password:updated"); return { error: null }; },
    async signOut({ scope }: { scope: string }) {
      calls.push(`signout:${scope}`);
      return { error: revocationError ? error("service_unavailable") : null };
    },
  } as unknown as Parameters<typeof recoverPassword>[0];
  return { calls, auth };
}

test("recovery verifies proof before updating and revokes old refresh sessions", async () => {
  const { auth, calls } = recoveryFixture();
  assert.deepEqual(await recoverPassword(auth, "reader@example.org", "01234567", "new-fixture-password"), { reset: true, sessionsRevoked: true });
  assert.deepEqual(calls, ["verify:recovery", "password:updated", "signout:global"]);
  assert.match((await recoverPassword(auth, "reader@example.org", "01234567", "another-fixture-password")).error ?? "", /already used/);
  assert.equal(calls.filter((call) => call === "password:updated").length, 1);
});

test("invalid, expired, rate-limited and mismatched proofs never update a password", async () => {
  for (const scenario of [{ verificationError: "otp_expired" }, { verificationError: "over_request_rate_limit" }, { returnedEmail: "another@example.org" }]) {
    const { auth, calls } = recoveryFixture(scenario);
    assert.ok((await recoverPassword(auth, "reader@example.org", "01234567", "new-fixture-password")).error);
    assert.deepEqual(calls, ["verify:recovery"]);
  }
  assert.match(verificationMessage("over_request_rate_limit"), /Too many/);
});

test("reports an incomplete session revocation without repeating password mutation", async () => {
  const { auth, calls } = recoveryFixture({ revocationError: true });
  assert.deepEqual(await recoverPassword(auth, "reader@example.org", "01234567", "new-fixture-password"), { reset: true, sessionsRevoked: false });
  assert.equal(calls.filter((call) => call === "password:updated").length, 1);
});

test("auth email templates use Supabase variables and the canonical Hostinger domain", () => {
  for (const file of ["confirm-signup", "recovery", "email-change", "password-changed"]) {
    const body = readFileSync(`deployment/auth-email/${file}.html`, "utf8");
    assert.match(body, /TradeX Insights/);
    assert.match(body, /https:\/\/tradexinsights\.com/);
    assert.doesNotMatch(body, /vercel\.app|localhost/);
    if (file === "confirm-signup" || file === "recovery") assert.match(body, /{{ \.Token }}/);
    if (file === "recovery") assert.doesNotMatch(body, /ConfirmationURL|TokenHash/);
  }
});
