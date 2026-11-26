# Local index and Python verification

Verification date is November 19, 2026. Work is on feat/ai-comparison-live-admin with the earlier uncommitted application work retained.

## Executed provider check

The approved probe used 12 Twelve Data request credits. No OpenAI request was made. SPX, NDX and DJI did not resolve to verified U.S. index listings in the returned catalog. SPY and DIA returned ETF identity on ARCX. QQQ returned ETF identity on XNMS. The provider returned daily and five-minute history for all three ETFs.

These saved reports use each snapshot's original retrieval instant as the research clock. They are explicitly historical demonstrations. All prices below are USD per ETF share.

| Requested benchmark | Verified proxy | Observed price | Estimated close | Historical residual range | Target session |
| --- | --- | ---: | ---: | --- | --- |
| S&P 500 | SPY | 719.44 | 719.36 | 713.64–724.82 | 2026-11-19 |
| Nasdaq-100 | QQQ | 654.86 | 654.75 | 646.45–662.86 | 2026-11-19 |
| Dow Jones Industrial Average | DIA | 494.42 | 494.35 | 490.33–498.02 | 2026-11-19 |

The daily walk-forward evaluation covered 198 samples from February 6 through November 18, 2026.

| Proxy | Forecast mean absolute percentage error | Naive last-price mean absolute percentage error |
| --- | ---: | ---: |
| SPY | 0.6807% | 0.6795% |
| QQQ | 1.0917% | 1.0895% |
| DIA | 0.6529% | 0.6535% |

There is no consistent improvement over the naive baseline. These measurements do not validate the intraday scaling or establish future accuracy.

## Actual Python results

The executed saved SPY dataset was filtered to completed daily bars through November 18, 2026. Each run started with USD 100,000, 90% cash allocation, USD 1 per-fill commission and 5 basis points of adverse slippage.

| Strategy and window | Final equity | Return | Maximum drawdown | Closed trades | Commission |
| --- | ---: | ---: | ---: | ---: | ---: |
| SMA 10/30, full | 103,564.12 | 3.56% | 5.11% | 4 | 8.00 |
| SMA 10/30, holdout | 98,641.63 | -1.36% | 2.34% | 2 | 4.00 |
| EMA 10/30, full | 103,320.82 | 3.32% | 5.20% | 5 | 10.00 |
| EMA 10/30, holdout | 97,583.89 | -2.42% | 4.70% | 3 | 6.00 |
| RSI 14/30/60, full | 104,046.03 | 4.05% | 3.41% | 1 | 2.00 |
| RSI 14/30/60, holdout | 100,000.00 | 0.00% | 0.00% | 0 | 0.00 |

The RSI holdout produced an unavailable win rate because no trade closed. Its full-window result contains one closed trade and provides little evidence about repeatability.

The SMA dashboard shows eight actual simulated orders, an equity curve, and price markers. All calculations were executed by the Python subprocess.

## Runtime and security observations

The new normal application APIs denied anonymous access with HTTP 401. Cross-origin local requests were rejected. The new authenticated pages and APIs still require successful signed-in Dev acceptance testing.

Concurrent local Python requests admitted one calculation and rejected the other. A failed Python child and a canceled child both released the job lease. A subsequent saved-data calculation returned the same USD 103,564.12 final equity.

The browser exercised saved SPY forecasting, SMA and RSI calculation, equity and price charts, trade history and the approved static Python code panel. Both interfaces passed 390, 768 and 1440 pixel overflow checks. Expanding evidence made no new provider call. The successful browser pass recorded no page exceptions and sent only saved-data requests.

Browser QA found a chart ResizeObserver sizing loop. Fixed chart-container heights resolved it. API QA found a same-origin mismatch caused by Next.js's internal localhost URL. The check now validates the browser Origin against the request Host and rejects cross-site requests. A targeted regression test covers it.

An isolated Python test also reproduced a negative-cash exit under an extreme price collapse and high commission. Python now rejects the unaffordable exit commission. The README documents this difference from the legacy TypeScript sell path.

A source scan checked the new modules against configured private secret values and found none. Credentials, virtual environment, market snapshots, logs and screenshots remain ignored.

## Verification artifacts

- .tools/index-python/final-tests.log
- .tools/index-python/final-build.log
- .tools/index-python/runtime-results.json
- .tools/agent-preview/route-results.json
- output/playwright/index-python/index-selection.png
- output/playwright/index-python/index-forecast.png
- output/playwright/index-python/python-strategy-lab.png

## Remaining release requirements

Live OpenAI index review was tested with mocks, including failed-stage recovery, without paid provider execution. Public deployment requires reviewed per-user quota integration for these agent reviews. The current opt-in metered review remains in the authorized local lab.

Obtain confirmation of the account's exact direct-index entitlement, data latency and commercial display/redistribution rights. Direct numerical index forecasts remain unavailable under the implemented verified instrument mapping.

Test the authenticated new pages with controlled Dev accounts, and verify Linux memory/CPU limits and operational recovery on a staging VPS. Resolve any account licensing requirements before enabling production feature flags.

No database schema changes are required by these features. No deployment, DNS change, database write, broker order, notification, payment, Git commit or push was performed.

## Final automated checks

| Check | Executed result |
| --- | --- |
| Python pytest | 18 passed |
| Next.js application test suite | 204 passed, 0 failed, 0 skipped |
| Included Python/TypeScript cross-engine cases | 12 passed |
| Focused index tests after the agent status changes | 8 passed |
| ESLint | Passed |
| TypeScript | Passed |
| Production build | Passed with Next.js Webpack |
| Standard Production route smoke checks | 30 passed |
| Production isolation and new-route access checks | 27 passed |
| git diff --check | Passed |

The build blanked private provider and service keys and blocked external application fetches. The route checks ran the built application locally in Production mode. No hosted deployment was created.
