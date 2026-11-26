import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { checkLabToken } from "./live-policy";
export const LAB_COOKIE = "tradex_agent_local";
export const SESSION_SECONDS = 30 * 60;

const signature = (time: string, secret: string) =>
  createHmac("sha256", secret)
    .update("tradex-agent-session:" + time)
    .digest("hex");
export function labSession(token: string, now = Date.now()) {
  const expiry = String(Math.floor(now / 1000) + SESSION_SECONDS);
  const session = expiry + "." + randomBytes(16).toString("hex");
  return session + "." + signature(session, token);
}

export function liveIdentity(
  request: Request,
  token: string,
  now = Date.now(),
) {
  const auth = request.headers.get("authorization");
  if (auth) return checkLabToken(auth, token) ? "automation" : null;
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(LAB_COOKIE + "="))
    ?.slice(LAB_COOKIE.length + 1);
  const match = /^(\d{1,12})\.([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(
    cookie ?? "",
  );
  if (
    !match ||
    Number(match[1]) * 1000 <= now ||
    !token ||
    !timingSafeEqual(
      Buffer.from(match[3], "hex"),
      Buffer.from(signature(match[1] + "." + match[2], token), "hex"),
    )
  )
    return null;
  return "browser:" + match[2];
}
