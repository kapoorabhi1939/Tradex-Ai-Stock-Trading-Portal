export function algoPreviewAllowed(
  env: Record<string, string | undefined>,
  host: string | null,
) {
  if (env.NODE_ENV !== "development" || env.VERCEL || env.NETLIFY || !host)
    return false;
  try {
    const u = new URL("http://" + host);
    return (
      !u.username &&
      !u.password &&
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash
    );
  } catch {
    return false;
  }
}
