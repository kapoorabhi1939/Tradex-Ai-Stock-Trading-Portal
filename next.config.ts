import type { NextConfig } from "next";

const config: NextConfig = {
  ...(process.env.TRADEX_STANDALONE === "true"
    ? { output: "standalone" as const, experimental: { cpus: 2 } }
    : {}),
  outputFileTracingIncludes: {
    "/api/python-lab": ["./python/strategies/*.py"],
  },
  allowedDevOrigins: ["127.0.0.1"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          ...(process.env.TRADEX_INTERNAL_TESTING === "true"
            ? [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }]
            : []),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default config;
