import Link from "next/link";
import { PageHeading, Panel, SectionTitle } from "@/components/ui";
import { InstrumentSearch } from "@/components/instrument-search";
import { getWatchlist } from "@/lib/workspace";
export const metadata = { title: "Research" };
export default async function Research() {
  const watchlist = await getWatchlist();
  return (
    <>
      <PageHeading
        eyebrow="RESEARCH"
        title="Find your next perspective."
        description="Research U.S.-listed stocks and ETFs, with other supported markets available by symbol."
      />
      <Panel>
        <h2>Choose your research</h2>
        <div className="discovery-links">
          <Link href="/research/agents">
            Five-agent research & saved results ↗
          </Link>
          <Link href="/research/scanner">Market Scanner & discovery ↗</Link>
          <Link href="/strategies/algo">Algorithmic Trading Terminal ↗</Link>
          <Link href="/research/indices">Index closing forecast ↗</Link>
          <Link href="/strategies">Python Strategy Lab ↗</Link>
        </div>
      </Panel>
      <Panel className="research-discovery">
        <span className="eyebrow">EXPLORE THE MARKETS</span>
        <h2>Every idea starts with a closer look.</h2>
        <InstrumentSearch />
        <p className="muted">
          Search by company name or symbol. Available markets depend on the
          connected data service.
        </p>
      </Panel>
      <Panel>
        <SectionTitle
          title="Your research shortcuts"
          sub="Continue with a saved instrument"
        />
        <div className="discovery-links">
          {(watchlist.length
            ? watchlist.map((i) => i.ticker)
            : ["AAPL", "MSFT", "NVDA", "AMZN", "TSLA"]
          ).map((s) => (
            <Link key={s} href={"/research/" + s} prefetch={false}>
              <span className="symbol-mark">{s.slice(0, 2)}</span>
              <strong>{s}</strong>
              <span>Open research ↗</span>
            </Link>
          ))}
        </div>
      </Panel>
    </>
  );
}
