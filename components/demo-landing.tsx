import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  Compass,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { MarketingHeader, MarketingFooter } from "./marketing-shell";
import { BrandTagline } from "./brand-tagline";
const features = [
  [
    ClipboardList,
    "From draft to published",
    "Create a simulated trading call, publish it, and see the Member Preview update.",
  ],
  [
    Compass,
    "One research workspace",
    "Explore sample movers, interactive charts, independent Tradex calculations and honest disconnected AI states.",
  ],
  [
    MessageSquare,
    "A complete support loop",
    "Open a sample ticket, reply from Admin Preview and follow its status.",
  ],
  [
    ShieldCheck,
    "A safe demonstration",
    "No real accounts, payments, trades, market-provider requests or external notifications.",
  ],
] as const;
export function DemoLanding() {
  return (
    <main id="main-content" className="marketing-page landing-v2">
      <MarketingHeader demo />
      <BrandTagline />
      <section className="launch-hero">
        <div>
          <span className="launch-pill">
            DEMO / SIMULATED · U.S. MARKET RESEARCH
          </span>
          <h1>Explore Tradex. See the whole workflow.</h1>
          <p>
            A connected demonstration of editorial research, trading calls,
            membership previews and support. Switch between member and admin
            perspectives in one workspace.
          </p>
          <div className="hero-actions">
            <Link href="/demo" className="button">
              Explore Member Preview <ArrowRight size={16} />
            </Link>
            <Link href="/demo?mode=admin" className="button secondary">
              Open Admin Preview
            </Link>
          </div>
          <span className="hero-caption">
            No account required. No real transactions or investment performance.
          </span>
        </div>
        <div className="product-preview">
          <div className="preview-top">
            <span>
              <i /> ONE CONNECTED DEMO
            </span>
            <strong>Tradex AI</strong>
          </div>
          <div className="preview-instrument">
            <span className="symbol-mark large">TX</span>
            <div>
              <small>SIMULATED WORKSPACE</small>
              <h2>Publish. Explore. Understand.</h2>
              <p>Calls · Insights · Charts · Plans · Support</p>
            </div>
          </div>
          <div className="preview-chart" aria-hidden="true">
            <svg viewBox="0 0 600 160">
              <path d="M0 130 L70 120 L130 128 L200 82 L265 98 L330 55 L405 70 L475 31 L540 48 L600 23" />
            </svg>
          </div>
          <div className="preview-footer">
            <span>SAMPLE DATA</span>
            <span>SHARED LOCAL STATE</span>
            <span>NO LIVE EXECUTION</span>
          </div>
        </div>
      </section>
      <section className="launch-section-head">
        <p className="eyebrow">BUILT TO EXPLORE</p>
        <h2>Two perspectives. One clear experience.</h2>
        <p>
          All preview data stays in this browser and origin. It is not shared
          with other visitors or stored in a production database.
        </p>
      </section>
      <section className="launch-pillars">
        {features.map(([Icon, title, description]) => (
          <article key={title}>
            <Icon size={22} />
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </section>
      <section className="launch-cta">
        <ShieldCheck size={25} />
        <div>
          <h2>Start with the member view.</h2>
          <p>
            Use the header switcher to explore admin controls. Reset Demo Data
            restores the original samples.
          </p>
        </div>
        <Link href="/demo" className="button">
          Enter the demo <ArrowRight size={15} />
        </Link>
      </section>
      <MarketingFooter demo />
    </main>
  );
}
