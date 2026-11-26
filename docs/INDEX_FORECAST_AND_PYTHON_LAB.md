# Index forecast and Python Strategy Lab

## Verified provider scope

The controlled Twelve Data probe on November 19, 2026 reserved 12 provider credits. It searched SPX, NDX and DJI and requested quote, daily and five-minute observations for SPY, QQQ and DIA. It used the existing key and existing configured request limits. Provider payloads and the audit are retained in the ignored .cache/tradex-index-probe directory.

No matching U.S. index listing was found under the requested aliases. SPX returned unrelated shares and a European ETF. NDX returned an unrelated German-listed ADR. DJI had no exact matching listing in the returned catalog. This check does not establish whether a separate Twelve Data index product or another licensed identifier is available on the account.

The implemented direct-index mode returns Direct index data unavailable. The explicit fallback is SPY for S&P 500 research, QQQ for Nasdaq-100 research and DIA for Dow Jones Industrial Average research. Prices and estimates remain ETF USD share prices.

SPY and DIA returned ETF metadata on ARCX. QQQ returned ETF metadata on XNMS. All three returned USD, America/New_York, 260 daily candles and 78 five-minute candles. Each response is validated for ticker, asset type, MIC, exchange, interval, currency and OHLC consistency. The account's actual subscription tier and certified latency remain unverified.

The saved demonstration evaluates each snapshot as of its recorded retrieval time and labels it historical. It makes no additional market or OpenAI request. The live mode requests daily history and completed five-minute bars when needed, using the existing cache and provider counters.

## Forecast calculation

The session target comes from a bounded XNYS calendar with UTC open and close instants. The current session is selected before its close. At or after the close, the next scheduled session is selected. Holidays, weekends, daylight saving and 13:00 early closes are included.

Only completed daily bars preceding the target session enter the calculation. During an open session, the latest completed five-minute bar becomes the anchor. Missing intraday coverage or observations older than 20 minutes produce an unavailable result. Before the open or after the previous close, the last completed regular-session daily close is the anchor. The exact observation instant and age are displayed.

For daily log returns r, the forecast drift is 0.25 times the mean of the last 60 returns, bounded to plus or minus two standard deviations. With anchor P and remaining-session fraction f, the estimate is P times exp(drift times f).

Daily walk-forward forecasts use only their preceding 60 returns. Each forecast's realized next-session residual is recorded. The displayed bounds use the 10th and 90th residual percentiles, scaled by the square root of f, and expand to include the point estimate if both residual percentiles lie on one side. The intraday scaling is an assumption with unvalidated coverage. No confidence percentage is produced.

The report compares rolling mean absolute percentage error against a naive last-price forecast. It reports the actual sample count and date range. These measurements describe historical daily errors and do not establish live intraday accuracy.

## Five-agent integration

The shared roles are Market Scanner, Technical Analyst, Research Analyst, Risk Analyst and Coordinator. Their default reviews are deterministic calculations and source limitations from the validated snapshot. The Research Analyst uses retrieved market and calendar evidence. It explicitly records missing news, breadth and constituent data.

An opt-in local OpenAI review uses the existing Responses adapter, structured finding validator, tool evidence references, model configuration, spending ledger, single-run admission and durable checkpoint mechanism. Agents receive the numerical baseline and can select assessments and evidence. They cannot change its target. Company SEC retrieval is excluded from this index workflow.

Optional OpenAI review was tested with mocks. No paid OpenAI request was authorized or made for this implementation. Failed review stages can be reopened through Open saved agent review and Resume Research, within the original per-run and global budget limits. Baseline reports remain available when a review fails.

Existing stock research checkpoints and original Algo Preview behavior are retained.

## Routes and security

Authenticated app routes are /research/indices and /strategies. Their pages require the existing Supabase user session, and their API handlers verify the authenticated user and same-origin request. /strategies is included in protected navigation and safe login redirects.

Local review routes are /agent-preview with Index Forecast selected and /algo-preview/python. Their preview APIs use loopback and development guards. Saved real data and provider requests require the existing local lab authorization cookie. Production denies preview pages and endpoints, including spoofed localhost headers.

Production index execution requires TRADEX_INDEX_FORECAST_ENABLED=true. Python execution requires TRADEX_PYTHON_ENABLED=true. Both require TRADEX_MARKET_DISPLAY_APPROVED=true, in addition to authentication. These deployment flags are opt-in and have not been set in any hosted environment.

Metered index OpenAI review is limited to the authorized local lab in this release. Production-wide OpenAI agent access needs separately reviewed per-user quota integration, cross-host admission and licensing. The existing production stock forecasts are preserved.

## Market-data display rights

Twelve Data states that metadata visibility does not establish entitlement. Its personal/internal plans have restrictions on commercial display, while business usage and redistribution can require agreements and exchange permissions. External display rights for tradexinsights.com must be confirmed for the actual account and exact instruments before launch.

The public API probe cannot verify contractual display rights. The production display gate remains closed until that approval is recorded by the operator.

References

- https://www.nyse.com/trade/hours-calendars
- https://github.com/gerrymanoim/exchange_calendars
- https://support.twelvedata.com/en/articles/5332349-commercial-and-personal-usage
- https://support.twelvedata.com/en/articles/9935903-us-equities-market-data
- https://twelvedata.com/terms

## Deployment prerequisites

Install Python and the pinned local dependencies on a staging host. Test Linux process limits and filesystem permissions on the one-vCPU, 4-GB machine before enabling execution. See python/README.md for startup, lease recovery and packaging instructions.

Verify Supabase authentication on the new routes with a controlled Dev account before launch. Confirm approved data display rights, entitlement/latency guarantees and calendar updates. Approve production feature flags and any paid agent testing separately.

No database migrations are required. Database schemas, existing memberships, payments, notifications and broker connectivity are unchanged by these modules.
