import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Brand, Disclaimer } from "./ui";

export function MarketingHeader({ demo = false }: { demo?: boolean }) {
  return (
    <header className="marketing-header">
      <Brand />
      <nav aria-label="Public navigation">
        <Link href={demo ? "/demo?mode=member&section=movers" : "/markets"}>
          {demo ? "Sample markets" : "Markets"}
        </Link>
        <Link href="/pricing">Pricing</Link>
        <Link href={demo ? "/demo?mode=admin" : "/login"}>
          {demo ? "Admin Preview" : "Sign in"}
        </Link>
        <Link href={demo ? "/demo" : "/signup"} className="button small-button">
          {demo ? "Open demo" : "Create account"} <ArrowRight size={14} />
        </Link>
      </nav>
    </header>
  );
}

export function MarketingFooter({ demo = false }: { demo?: boolean }) {
  return (
    <footer className="marketing-footer">
      <Brand />
      <nav aria-label="Footer navigation">
        <Link href={demo ? "/demo?mode=member&section=movers" : "/markets"}>
          {demo ? "Sample markets" : "Markets"}
        </Link>
        <Link href="/pricing">Pricing</Link>
        <Link href={demo ? "/demo" : "/signup"}>
          {demo ? "Member Preview" : "Create account"}
        </Link>
        <Link href={demo ? "/demo?mode=admin" : "/login"}>
          {demo ? "Admin Preview" : "Sign in"}
        </Link>
      </nav>
      <Disclaimer />
    </footer>
  );
}
