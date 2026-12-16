import { isolatedDemoDeployment } from "@/lib/deployment-mode";
import { internalTesting } from "@/lib/internal-testing";
import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://tradexinsights.com"),
  ...(isolatedDemoDeployment() || internalTesting()
    ? { robots: { index: false, follow: false } }
    : {}),
  title: {
    default: "Tradex AI — Clarity before conviction",
    template: "%s | Tradex AI",
  },
  description:
    "Market research, explainable technical signals, and portfolio insights.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
