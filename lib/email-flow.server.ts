import "server-only";
import { cookies } from "next/headers";
import { authEmail, EMAIL_FLOW_SECONDS, EMAIL_RESEND_SECONDS } from "./email-verification";

export type EmailFlow = "signup" | "recovery";

export async function emailFlow(kind: EmailFlow) {
  const jar = await cookies();
  const key = `tradex-${kind}-email`;
  return {
    read() {
      const value = jar.get(key)?.value ?? "";
      const separator = value.indexOf("|");
      if (separator < 1) return null;
      const email = authEmail(value.slice(separator + 1));
      const time = Number(value.slice(0, separator));
      const now = Date.now();
      if (!email || !Number.isFinite(time) || time > now || now - time >= EMAIL_FLOW_SECONDS * 1000) return null;
      return { email, resendAt: time + EMAIL_RESEND_SECONDS * 1000 };
    },
    set(email: string) {
      jar.set(key, `${Date.now()}|${email}`, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: EMAIL_FLOW_SECONDS,
      });
    },
    clear() {
      jar.delete(key);
    },
  };
}
