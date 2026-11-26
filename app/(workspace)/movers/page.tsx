import Link from "next/link";
import { PageHeading, Panel, Change } from "@/components/ui";
import { SetupNotice, EditorialCards } from "@/components/integrated-content";
import { editorialRepository } from "@/lib/editorial-server";
import { market } from "@/lib/market-data/provider";
import { marketMoney } from "@/lib/format";
export const metadata = { title: "Top Movers" };
export default async function Movers() {
  const repository = await editorialRepository(),
    result = await repository.list("mover");
  const symbols = [
    ...new Set([
      ...result.data.map((e) => e.symbol),
      "AAPL",
      "MSFT",
      "NVDA",
      "AMZN",
      "TSLA",
    ]),
  ].slice(0, 5);
  const quotes = await market.quotes(symbols);
  const available = symbols
    .map((s) => quotes[s])
    .filter((q) => q?.data && q.data.percentChange !== null)
    .sort((a, b) => b.data!.percentChange! - a.data!.percentChange!);
  return (
    <>
      <PageHeading
        eyebrow="MARKETS / TOP MOVERS"
        title="Movement with context."
        description="Percentage changes within a focused U.S. stock list, not an exchange-wide leaderboard. Twelve Data quotes reuse the existing server cache; no polling."
      />
      <div className="insights-grid">
        {available.map((q) => (
          <Panel key={q.data!.symbol}>
            <Link className="text-link" href={"/research/" + q.data!.symbol}>
              {q.data!.symbol} · {q.data!.name}
            </Link>
            <h2>{marketMoney(q.data!.price, q.data!.currency)}</h2>
            <Change value={q.data!.percentChange!} />
            <p>
              {q.data!.percentChange! > 0
                ? "Gainer"
                : q.data!.percentChange! < 0
                  ? "Loser"
                  : "Unchanged"}
            </p>
            <small>
              {q.stale ? "Cached / stale" : "Provider snapshot"} ·{" "}
              {new Date(q.data!.timestamp).toLocaleString("en-US")}
            </small>
          </Panel>
        ))}
      </div>
      {symbols
        .filter(
          (s) => !quotes[s]?.data || quotes[s]?.data?.percentChange === null,
        )
        .map((s) => (
          <Panel key={s}>
            <h2>{s}</h2>
            <p role="status">
              {quotes[s]?.error ?? "Price change unavailable."} No simulated
              prices are substituted.
            </p>
          </Panel>
        ))}
      <h2>Editorial highlights</h2>
      {result.error ? (
        <SetupNotice error={result.error} />
      ) : (
        <EditorialCards entries={result.data} />
      )}
    </>
  );
}
