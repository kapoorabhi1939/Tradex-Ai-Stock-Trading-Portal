# Tradex V2 architecture

Tradex V2 compares three independent market opinions built from one normalized Twelve Data snapshot. Tradex Forecast is always available and deterministic. The ChatGPT and Claude cards remain visibly disconnected until official server-side API keys are configured; the application never substitutes sample forecasts or sources.

## Technical snapshot and formulas

`lib/technical-analysis/index.ts` calculates every deterministic input once from the quote and the existing chronological daily candles. The same immutable snapshot is passed to each forecast provider.

- **Simple moving average (SMA n):** arithmetic mean of the last `n` daily closes. V2 calculates SMA 20, 50 and 60.
- **Momentum n:** `(latest close / close n sessions ago - 1) × 100`. V2 calculates five-session and twenty-session momentum.
- **RSI 14:** simple fourteen-session average gains and losses, converted with `100 - 100 / (1 + average gain / average loss)`. No-loss and unchanged windows are handled explicitly.
- **ATR 14:** mean of fourteen true ranges. Each true range is the maximum of high-low, absolute high-previous-close and absolute low-previous-close.
- **Historical volatility:** standard deviation of twenty daily logarithmic returns, annualized with `sqrt(252)` and expressed as a percentage.
- **Relative volume:** latest daily volume divided by the mean of the preceding twenty valid daily volumes.
- **Classic pivot:** `(high + low + close) / 3` from the latest daily bar. `R1 = 2P - low`, `R2 = P + high - low`, `S1 = 2P - high`, and `S2 = P - high + low`.
- **Support and resistance:** the closest valid derived level below and above current price, selected from the twenty-day extremes, pivot levels and moving averages.
- **Trend:** bullish when price is above SMA 20, SMA 20 is above SMA 50 and twenty-session momentum is positive; bearish for the inverse; neutral otherwise.
- **52-week range:** uses up to 252 sessions only when at least 200 daily observations exist.

Invalid prices, incomplete windows and missing volume return `null` for the affected indicator instead of inventing a value. A valid positive quote and price history are required to build the snapshot.

## Tradex Forecast methodology

`lib/forecasts/tradex.ts` implements the deterministic Tradex provider. Its bounded 0–100 score weights five- and twenty-session momentum, price versus SMA 20, SMA 20 versus SMA 60, RSI position, trend and price versus the classic pivot. Missing factors are removed and the remaining weights are normalized.

Scores of 59 or more are bullish, 41 or less are bearish, and the middle range is neutral. Confidence combines factor magnitude, directional agreement, data completeness and a penalty for elevated historical volatility. Confidence describes consistency of the model evidence and is not a probability of profit.

Seven-day and thirty-day targets use clipped recent drift plus ATR-scaled directional adjustment. Ranges use the larger of ATR, annualized historical-volatility movement and a minimum price movement, then are gently anchored toward nearby pivot/support/resistance levels. The UI labels these as estimates and ranges, never guaranteed future prices.

## Shared provider contract

All providers normalize to `ForecastResult` in `lib/forecasts/types.ts`:

- provider and model
- bullish, neutral or bearish direction
- bounded confidence and optional deterministic score
- current price
- seven-day target, low and high
- thirty-day target, low and high
- reasons, risks and researched sources
- generation and market-data timestamps
- whether web research occurred

`lib/forecasts/prompt.ts` creates the shared independent-analysis instructions. Both external providers receive the same technical snapshot, horizons and strict output schema. Neither receives another provider's result or the Tradex conclusion.

`lib/forecasts/schema.ts` defines the structured JSON schema and validates direction, integer confidence, positive ordered ranges, reason/risk limits, safe HTTP(S) source URLs and research/source consistency. Researched output without a source is rejected. Sources without claimed research are also rejected.

## OpenAI and Anthropic adapters

`lib/forecasts/provider-core.ts` contains fetch-injectable adapters so automated tests can exercise them without credentials or network calls.

- OpenAI uses the Responses API, the official `web_search` tool, `store: false` and strict JSON-schema output. The default model is `gpt-5.6-luna` and may be changed with `OPENAI_FORECAST_MODEL`.
- Anthropic uses the Messages API, the official `web_search_20260318` tool and `output_config.format` JSON-schema output. The default model is `claude-sonnet-5` and may be changed with `ANTHROPIC_FORECAST_MODEL`.

Keys are read only by the `server-only` wrappers. They have no `NEXT_PUBLIC_` prefix and are never returned to the browser, logged or stored in Supabase. With keys absent, adapters return `not_connected`; no network request is made and no forecast/source values are rendered.

When connected, each model is instructed to research current reputable public material independently, including official investor relations, filings, earnings, guidance, material company developments, relevant sector/macro context and credible analyst commentary. Material external factors require sources. The source list links to original HTTP(S) pages.

## Cache, concurrency and usage

The V2 migration stores successful external forecasts in `ai_forecasts` for the authenticated owner. Research reads the latest unexpired provider result for that user and symbol. New results expire after 45 minutes. Cache hits do not increment usage.

A React request cache plus an in-process single-flight map deduplicates render work. `claim_ai_generation` adds a two-minute database claim keyed by user, symbol and provider, preventing simultaneous generation across application instances. Failed calls release the claim; a successful `record_ai_forecast` stores the normalized payload, releases the claim and increments that provider's monthly usage atomically. The database unique key prevents duplicate storage for the same user/provider/market snapshot.

`ai_usage` is keyed by user, provider and calendar month. Only a successful external provider result that is securely persisted increments usage. Tradex Forecast and disconnected/error states do not consume allowance.

## Memberships and entitlements

`lib/membership/entitlements.ts` is the single product-policy source. Server components and server actions call its helpers; plan checks are not reconstructed in client code.

| Plan  |  Price | External forecasts / month | Alert limit | Market access                            |
| ----- | -----: | -------------------------: | ----------: | ---------------------------------------- |
| Free  |     $0 |                          2 |           5 | U.S. equities                            |
| Plus  |  $9.99 |                         10 |          20 | Free plus ETFs and indexes               |
| Pro   | $19.99 |                         40 |         100 | Plus plus forex, crypto and commodities  |
| Elite | $39.99 |                        100 |         250 | Pro plus highest comparison/usage access |

Options and Futures remain inaccessible because no legitimate data provider is connected. Their presence in the type model does not imply live data.

`memberships` gives each Supabase user one current membership. The migration backfills existing users to Free and installs an `auth.users` trigger that creates a profile when needed and a Free membership for every new signup. Users can read their own membership but cannot insert or update it. Alert limits are checked in the server action and again by a database trigger.

`membership_transactions` is future billing storage. No Stripe integration, checkout or payment acceptance exists. Users can read only their own immutable history. Empty history is rendered as “No billing transactions yet.” Revenue in admin is the sum of real `succeeded` transaction rows; with none it is $0.

## Live admin security and data

The current local admin foundation replaces the V2 email gates with a Supabase-backed role keyed by immutable Auth user UUID. Server routes and actions call the database tradex_is_admin predicate. RLS and existing live-admin RPCs use the same predicate. Ordinary users cannot change their roles or gain access through user metadata.

See [ADMIN_DAILY_CALLS.md](ADMIN_DAILY_CALLS.md) for the development migration and safe owner-only role assignment. Apply the new migration only to an isolated development database while this phase remains local only. Historical V2 allowlist seeding below applies only to the previous deployment; it is not the current role-assignment method.
No service-role key is required or exposed. Browser code never queries `auth.users`. The admin pages call narrow RPCs that return only required account, membership, usage and aggregate fields. Normal and anonymous callers are rejected. Manual plan assignment runs through `admin_set_membership`, validates the plan, requires the database admin gate and records the previous/new plan plus acting admin email in `membership_audit_log`.

The overview, users, memberships, transaction history, product analytics and AI status pages use live Supabase values. There are no example users, fake MRR or demo disclosure. Provider status checks only whether a server key is configured; key values are never shown.

## Applying the V2 migration

Apply migrations in order:

1. `supabase/migrations/202609100001_tradex_mvp.sql`
2. `supabase/migrations/202609160001_tradex_v2.sql`

Then, in the private Supabase SQL editor, seed the same authorized address already configured in `TRADEX_ADMIN_EMAILS` without placing it in source control:

```sql
insert into public.tradex_admins(email)
values (lower('<configured-admin-email>'))
on conflict (email) do nothing;
```

The placeholder must be replaced privately. Do not put the real address in documentation, commits or chat.

## Configuration states and deliberate limits

Required local variables remain `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `TWELVE_DATA_API_KEY`. `TRADEX_ADMIN_EMAILS` is retained only for previous deployments; current local access uses database roles. `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` are optional; absent keys are the expected V2 review state.

V2 does not implement Stripe, checkout, real payments, options/futures data, automated stock picks or personalized investment advice. OpenAI and Anthropic code is tested with mocks only until official keys are supplied.
