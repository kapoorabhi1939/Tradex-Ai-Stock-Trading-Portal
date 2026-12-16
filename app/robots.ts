import type { MetadataRoute } from "next";
import { internalTesting } from "@/lib/internal-testing";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: internalTesting()
        ? "/"
        : [
            "/admin",
            "/dashboard",
            "/research",
            "/portfolio",
            "/alerts",
            "/settings",
            "/verify-email",
            "/forgot-password",
          ],
    },
  };
}
