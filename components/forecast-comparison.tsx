import { CapacityNotice } from "./member-upgrade";
import { ExternalLink, Gauge, ShieldAlert, Sparkles } from "lucide-react";
import { marketMoney } from "@/lib/format";
import type { TechnicalSnapshot } from "@/lib/technical-analysis";
import {
  compareForecasts,
  createTradexTakeaway,
} from "@/lib/forecasts/consensus";
import type { Forecast, ForecastResult } from "@/lib/forecasts/types";
import { Panel, SectionTitle } from "./ui";

const providerName = {
  tradex: "Tradex Forecast",
  openai: "ChatGPT Forecast",
  anthropic: "Claude Forecast",
} as const;
const providerDetail = {
  tradex: "Deterministic technical model",
  openai: "OpenAI independent analysis",
  anthropic: "Anthropic web research",
} as const;
const compact = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function value(value: number | null, suffix = "") {
  return value === null ? "Unavailable" : `${compact.format(value)}${suffix}`;
}
function price(amount: number | null, currency: string) {
  return amount === null ? "Unavailable" : marketMoney(amount, currency);
}

function ForecastCard({
  result,
  currency,
}: {
  result: ForecastResult;
  currency: string;
}) {
  if (result.status !== "available") {
    const unavailableTitle =
      result.status === "not_connected"
        ? "Not connected"
        : result.status === "rate_limited"
          ? "Rate limited"
          : "Temporarily unavailable";
    return (
      <article className="forecast-card forecast-unavailable">
        <div className="forecast-card-head">
          <div>
            <span className="eyebrow">{providerName[result.provider]}</span>
            <h3>{unavailableTitle}</h3>
          </div>
          <ShieldAlert size={20} />
        </div>
        <p>{result.status === "not_connected" ? "This model is currently unavailable." :
          result.message.includes("monthly AI forecast allowance") ? "You’ve reached your monthly forecast limit." :
          "We couldn’t load this forecast. Please try again later."}</p>
      </article>
    );
  }
  const forecast = result.forecast;
  return (
    <article className={`forecast-card forecast-${forecast.direction}`}>
      <div className="forecast-card-head">
        <div>
          <span className="eyebrow">{providerName[result.provider]}</span>
          <h3>{forecast.direction}</h3>
        </div>
        <span className="forecast-confidence">
          {typeof forecast.score === "number"
            ? `${forecast.score}/100 score · `
            : ""}
          {forecast.confidence}% confidence
        </span>
      </div>
      <p className="forecast-model">
        {providerDetail[result.provider]} · {forecast.model}
        {result.cached ? " · cached" : ""}
      </p>
      <div className="forecast-horizons">
        <div>
          <span>7-day target</span>
          <strong>{price(forecast.sevenDay.target, currency)}</strong>
          <small>
            {price(forecast.sevenDay.low, currency)}–
            {price(forecast.sevenDay.high, currency)}
          </small>
        </div>
        <div>
          <span>30-day target</span>
          <strong>{price(forecast.thirtyDay.target, currency)}</strong>
          <small>
            {price(forecast.thirtyDay.low, currency)}–
            {price(forecast.thirtyDay.high, currency)}
          </small>
        </div>
      </div>
      <div className="forecast-evidence">
        <strong>Why</strong>
        <p className="forecast-summary">{forecast.summary}</p>
        <strong>Bullish factors</strong>
        <ul className="forecast-reasons">
          {forecast.bullFactors.slice(0, 3).map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <strong>Bearish factors</strong>
        <ul className="forecast-reasons forecast-risks">
          {forecast.bearFactors.slice(0, 3).map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <strong>Risks</strong>
        <ul className="forecast-reasons forecast-risks">
          {forecast.risks.slice(0, 3).map((risk) => (
            <li key={risk}>{risk}</li>
          ))}
        </ul>
      </div>
      <small className="forecast-generated">
        Generated {new Date(forecast.generatedAt).toLocaleString("en-US")}
      </small>
      {forecast.sources.length > 0 && (
        <div className="forecast-sources">
          <strong>Research sources</strong>
          {forecast.sources.slice(0, 4).map((source) => (
            <a
              key={source.url}
              href={source.url}
              target="_blank"
              rel="noreferrer"
            >
              {source.title}
              <ExternalLink size={12} />
            </a>
          ))}
        </div>
      )}
    </article>
  );
}

export function ForecastComparison({
  snapshot,
  results,
  usage,
}: {
  snapshot: TechnicalSnapshot;
  results: ForecastResult[];
  usage: {
    used: number;
    allowance: number;
    period: string;
    unlimited?: boolean;
  };
}) {
  const available = results
    .filter(
      (result): result is Extract<ForecastResult, { status: "available" }> =>
        result.status === "available",
    )
    .map((result) => result.forecast);
  const agreement = compareForecasts(available);
  const takeaway = createTradexTakeaway(available, snapshot);
  const technicals = [
    ["Trend", snapshot.trend],
    ["RSI (14)", value(snapshot.rsi14)],
    ["20-day SMA", price(snapshot.sma20, snapshot.currency)],
    ["50-day SMA", price(snapshot.sma50, snapshot.currency)],
    ["20-day momentum", value(snapshot.momentum20, "%")],
    ["Historical volatility", value(snapshot.historicalVolatility, "%")],
    ["Classic pivot", price(snapshot.classicPivot, snapshot.currency)],
    ["Support", price(snapshot.support, snapshot.currency)],
    ["Resistance", price(snapshot.resistance, snapshot.currency)],
    ["Relative volume", value(snapshot.relativeVolume, "×")],
    ["ATR (14)", price(snapshot.atr14, snapshot.currency)],
    ["52-week high", price(snapshot.high52Week, snapshot.currency)],
    ["52-week low", price(snapshot.low52Week, snapshot.currency)],
  ] as const;
  return (
    <section className="forecast-experience" aria-labelledby="forecast-heading">
      <Panel className="technical-snapshot-panel">
        <SectionTitle
          title="Technical snapshot"
          sub={`${snapshot.observations} daily observations · as of ${snapshot.marketDataTimestamp.slice(0, 16).replace("T", " ")} UTC`}
        />
        <div className="technical-grid">
          {technicals.map(([label, metric]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{metric}</strong>
            </div>
          ))}
        </div>
      </Panel>
      <div className="forecast-section-head">
        <div>
          <p className="eyebrow">INDEPENDENT MODEL COMPARISON</p>
          <h2 id="forecast-heading">
            Three lenses on the same market snapshot.
          </h2>
        </div>
        <span className="usage-pill">
          {usage.unlimited
            ? "Local demo · unlimited AI forecasts"
            : `${usage.used} / ${usage.allowance} AI forecasts · ${usage.period}`}
        </span>
      </div>
      {!usage.unlimited && usage.used >= usage.allowance && results.some(r=>r.status !== "available" && r.message.includes("monthly AI forecast allowance")) &&
        <CapacityNotice used={usage.used} metric="externalForecastsPerMonth"/>}
      <div className="forecast-grid">
        {results.map((result) => (
          <ForecastCard
            key={result.provider}
            result={result}
            currency={snapshot.currency}
          />
        ))}
      </div>
      <div className="agreement-banner">
        <div>
          <span className="eyebrow">MODEL AGREEMENT</span>
          <strong>{agreement.label}</strong>
        </div>
        <span>
          {available.length} / {results.length} forecasts available · Available
          models: {agreement.availableModels.join(", ")}
        </span>
      </div>
      <div className="forecast-summary-grid">
        <Panel>
          <SectionTitle title="Model comparison" sub={agreement.label} />
          <div
            className="forecast-table"
            role="table"
            aria-label="Available forecast comparison"
          >
            <div role="row" className="forecast-table-head">
              <span>Model</span>
              <span>Direction</span>
              <span>Confidence</span>
              <span>7-day target</span>
              <span>30-day target</span>
            </div>
            {available.map((forecast: Forecast) => (
              <div role="row" key={forecast.provider}>
                <strong>{providerName[forecast.provider]}</strong>
                <span>{forecast.direction}</span>
                <span>{forecast.confidence}%</span>
                <span>
                  {price(forecast.sevenDay.target, snapshot.currency)}
                </span>
                <span>
                  {price(forecast.thirtyDay.target, snapshot.currency)}
                </span>
              </div>
            ))}
          </div>
          <p className="muted-copy">
            Confidence reflects model consistency and evidence quality. It is
            not a probability of profit.
          </p>
        </Panel>
        <Panel className="takeaway-panel">
          <div className="takeaway-icon">
            <Sparkles size={20} />
          </div>
          <p className="eyebrow">
            {available.length > 1 ? "MODEL TAKEAWAY" : "TRADEX TAKEAWAY"}
          </p>
          <h3>{takeaway.label}</h3>
          <span className="takeaway-action">
            <Gauge size={15} /> {takeaway.action}
          </span>
          <p>{takeaway.summary}</p>
          <small>
            Model forecasts are informational estimates and are not investment
            advice.
          </small>
        </Panel>
      </div>
    </section>
  );
}
