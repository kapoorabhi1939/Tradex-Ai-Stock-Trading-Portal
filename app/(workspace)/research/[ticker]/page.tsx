import { notFound } from "next/navigation";
import { getWatchlist } from "@/lib/workspace";
import { getAsset, getInstrument } from "@/lib/market-data/provider";
import { symbolKey } from "@/lib/market-data/normalizers";
import { MarketWorkspace } from "@/components/market-workspace";
import { ForecastComparison } from "@/components/forecast-comparison";
import { LockedFeature } from "@/components/product-surfaces";
import { Panel } from "@/components/ui";
import { buildTechnicalSnapshot } from "@/lib/technical-analysis";
import { getUserForecastExperience } from "@/lib/forecasts/user-experience";
import { getUserPlan } from "@/lib/membership/server";
import { loadAccessibleAsset } from "@/lib/asset-access";

export const metadata = { title: "Research" };
export default async function Research({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const { ticker } = await params;
  let symbol: string;
  try {
    symbol = symbolKey(decodeURIComponent(ticker));
  } catch {
    notFound();
  }
  const [watchlist, membership] = await Promise.all([
    getWatchlist(),
    getUserPlan(),
  ]);
  const access = await loadAccessibleAsset(symbol, membership.plan, {
    instrument: getInstrument,
    asset: getAsset,
  });
  if (access.status === "unavailable") {
    return (
      <Panel className="forecast-empty">
        <h2>Research access unavailable</h2>
        <p>
          Tradex could not verify this instrument category. Try again when
          market discovery is available.
        </p>
      </Panel>
    );
  }
  if (access.status === "restricted") {
    return (
      <LockedFeature
        title={`${access.instrument.name || symbol} research`}
        plan={access.requiredPlan}
      >
        Explore price history, momentum and trend signals for supported instruments in this market. Coverage varies by symbol.
      </LockedFeature>
    );
  }
  const asset = access.asset;
  const snapshot =
    asset.quote.data && asset.history.data?.length
      ? buildTechnicalSnapshot(asset.quote.data, asset.history.data)
      : null;
  const experience = snapshot
    ? await getUserForecastExperience(snapshot)
    : null;
  return (
    <>
      <MarketWorkspace
        asset={asset}
        saved={watchlist.some(
          (item) => item.ticker === asset.quote.data?.symbol,
        )}
      />
      {snapshot && experience ? (
        <ForecastComparison
          snapshot={snapshot}
          results={experience.results}
          usage={experience.usage}
        />
      ) : (
        <Panel className="forecast-empty">
          <h2>Forecast comparison unavailable</h2>
          <p>
            A valid quote and sufficient daily history are required before
            Tradex can calculate a forecast.
          </p>
        </Panel>
      )}
    </>
  );
}
