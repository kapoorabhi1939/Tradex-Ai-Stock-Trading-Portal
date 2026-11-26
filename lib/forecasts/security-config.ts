export function localUnlimitedRequested(
  env: Record<string, string | undefined>,
): boolean {
  if (
    env.NODE_ENV !== "development" ||
    env.VERCEL ||
    env.NETLIFY ||
    env.TRADEX_DEMO_DEPLOYMENT === "isolated" ||
    env.TRADEX_LOCAL_UNLIMITED_AI?.trim().toLowerCase() !== "true"
  )
    return false;
  const ref = env.TRADEX_DEV_SUPABASE_PROJECT_REF;
  if (!ref || !/^[a-z]{20}$/.test(ref)) return false;
  try {
    const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.hostname === ref + ".supabase.co"
    );
  } catch {
    return false;
  }
}
export function trustedForecastOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      /^[a-z0-9]{20}\.supabase\.co$/.test(url.hostname) &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}
