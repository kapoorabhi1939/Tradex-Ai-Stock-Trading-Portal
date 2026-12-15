// Server policy. Never pass UUID allowlists or execution secrets to client props.
type Environment = Record<string, string | undefined>;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function hostedResearchConfigured(env: Environment = process.env) {
  if (env.TRADEX_RESEARCH_RUNTIME !== "self-hosted" ||
      env.TRADEX_RESEARCH_ENABLED !== "true" || env.NODE_ENV !== "production" ||
      env.VERCEL || env.NETLIFY || env.TRADEX_DEMO_DEPLOYMENT === "isolated" ||
      env.TRADEX_INTERNAL_TESTING === "true") return false;
  try {
    const origin = new URL(env.TRADEX_RESEARCH_ORIGIN ?? "");
    const database = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return origin.protocol === "https:" && origin.origin === env.TRADEX_RESEARCH_ORIGIN &&
      !origin.username && !origin.password && !origin.port &&
      !["localhost", "127.0.0.1", "0.0.0.0"].includes(origin.hostname) &&
      database.origin === env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") &&
      database.protocol === "https:" && /^[a-z0-9]{20}\.supabase\.co$/.test(database.hostname) &&
      !!env.TRADEX_RESEARCH_DATA_DIR && /^(\/|[a-z]:[\\/])/i.test(env.TRADEX_RESEARCH_DATA_DIR);
  } catch { return false; }
}

export function hostedResearchUserAllowed(userId: string, admin: boolean, env: Environment = process.env) {
  if (!hostedResearchConfigured(env) || !uuid.test(userId)) return false;
  const ids = (env.TRADEX_RESEARCH_TEST_USER_IDS ?? "").split(",").map(id => id.trim());
  // Malformed configuration fails closed rather than silently accepting part of a list.
  if (ids.some(id => id && !uuid.test(id))) return false;
  return admin || ids.some(id => id.toLowerCase() === userId.toLowerCase());
}

export function hostedResearchRequestAllowed(request: Request, env: Environment = process.env) {
  if (!hostedResearchConfigured(env)) return false;
  const origin = new URL(env.TRADEX_RESEARCH_ORIGIN!);
  return request.headers.get("origin") === origin.origin &&
    request.headers.get("host")?.toLowerCase() === origin.host &&
    (!request.headers.get("x-forwarded-host") || request.headers.get("x-forwarded-host")?.toLowerCase() === origin.host);
}

export function hostedResearchLiveConfigured(env: Environment = process.env) {
  return hostedResearchConfigured(env) && env.TRADEX_RESEARCH_PAID_APPROVED === "true" &&
    env.TRADEX_MARKET_DISPLAY_APPROVED === "true" && env.TRADEX_RESEARCH_QUOTA_SCHEMA === "v1" &&
    !!env.SUPABASE_SERVICE_ROLE_KEY;
}

export function hostedMarketExecutionAllowed(env: Environment = process.env) {
  return hostedResearchConfigured(env) && env.TRADEX_RESEARCH_MARKET_REQUESTS_APPROVED === "true" &&
    env.TRADEX_MARKET_DISPLAY_APPROVED === "true";
}
