// Server policy; do not send account allowlists to client props.
export const INTERNAL_DEV_REF = "xukxyovhsfwpqpzlhsml";
export const INTERNAL_PROJECT_ID = "prj_FCgBllfRfhPVeMSJdEhlJoRf565x";
type Environment = Record<string, string | undefined>;
export function internalTesting(env: Environment = process.env) {
  return env.TRADEX_INTERNAL_TESTING === "true";
}
export function validInternalPreview(env: Environment = process.env) {
  if (!internalTesting(env)) return false;
  try {
    const u = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return (
      env.VERCEL === "1" &&
      env.VERCEL_ENV === "preview" &&
      env.VERCEL_PROJECT_ID === INTERNAL_PROJECT_ID &&
      u.origin === "https://" + INTERNAL_DEV_REF + ".supabase.co" &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}
export function internalUserAllowed(
  userId: string,
  env: Environment = process.env,
) {
  if (!internalTesting(env)) return true;
  if (!validInternalPreview(env) || !userId) return false;
  return (env.TRADEX_INTERNAL_TEST_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))
    .includes(userId);
}
export function internalProviderAllowed(env: Environment = process.env) {
  return !internalTesting(env);
}
