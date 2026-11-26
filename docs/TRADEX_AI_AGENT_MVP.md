# TradeX Stock Research Lab

## Automatic live discovery

Choose **Live Research**, unlock the local lab, and select **Find opportunities**. The default workflow screens a configurable 20-stock universe under the existing Twelve Data limits, assigns a common 70% cutoff, and advances up to two finalists into five-stage research. **Single-ticker research** remains available in the workflow selector. The [real execution report](./TRADEX_AGENT_LIVE_DISCOVERY_RESULTS.md) records the completed JPM and AAPL studies, recovered Risk stages, comparative conclusion and costs.

**Open latest discovery** reloads the saved local result without provider requests. **Resume incomplete research** can continue a failed candidate stage from its retained inputs, history and evidence. The local API uses the same development, loopback and authenticated gate as manual research. `TRADEX_AGENT_DISCOVERY_UNIVERSE` optionally selects and orders a comma-separated subset. The verified Basic plan allows eight credits per minute. The local experiment uses five per minute, a shared USD 2 reservation ledger, and USD 0.25 per workflow including resumes. Provider authorization and actual billing remain separate.

## Local activation and real-data verification

The local lab is configured with the owner's approved SEC contact, separate workstation access token, existing provider credentials and explicit live-mode switches. The local experiment ceiling is USD 2 within the approved USD 8 allocation. The per-run and UTC daily ceilings remain USD 0.25 and USD 1. The 20-call bound reserves no more than about USD 0.089 per study.

The AAPL evidence check retrieved 339 completed, split-adjusted daily candles from Twelve Data, July 10, 2025 through November 11, 2026. The latest included close was USD 355.63. Twelve Data reports the Nasdaq Global Select MIC XNGS for AAPL. The adapter now accepts the documented Nasdaq identifiers while requiring a matching symbol, exchange, currency, interval and timezone. Twelve Data data was retrieved at 18:22:13 UTC on November 13, 2026.

The evidence cutoff was June 17, 2026. EDGAR submissions and Company Facts returned Apple 10-K, 10-Q and 8-K records and source-backed financial facts. The May 1, 2026 10-Q (0000320193-26-000013) reported USD 111.184 billion of revenue and USD 29.578 billion of net income for the quarter ending March 28, 2026. Current news remains unavailable. [SEC submissions](https://data.sec.gov/submissions/CIK0000320193.json) · [SEC Company Facts](https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json)

| EMA 12/26 simulation | Window | Return | Max drawdown | Closed trades | Fees |
| --- | --- | ---: | ---: | ---: | ---: |
| Exploration | Aug 15, 2025 – Jun 17, 2026 | +5.46% | 7.26% | 1 | USD 3 |
| Chronological holdout | Jun 18 – Nov 11, 2026 | +9.93% | 9.76% | 1 | USD 3 |

The backtest settings were USD 100,000 virtual capital, 90% allocation, USD 1 per fill and 5 bps slippage. Results are simulated from actual historical candles. The two windows start with separate virtual capital.

OpenAI account verification for GPT-5.6 Luna returned HTTP 401. No metered Responses calls were sent during that check. The OpenAI assessment, tool choices and usage remain unverified against the live service. The trace panels were verified separately using mocked provider responses and display the actual instructions, prior findings, validated tool arguments, tool evidence, citations, structured output and per-agent usage available to the app.

## Live Research setup

The lab has two entry points in the same UI at [http://127.0.0.1:3000/agent-preview](http://127.0.0.1:3000/agent-preview). **Demo** stays offline. **Live Research** is a separate, server-gated workflow that uses Twelve Data, SEC EDGAR and the OpenAI Responses API. The implementation was exercised with mocked providers. Provider access and the first live research run require separate approval.

The environment file is the repository root `.env.local`. `OPENAI_API_KEY` and `TWELVE_DATA_API_KEY` were present during inspection. Keep both in that file. The live lab needs two additional local values.

- `TRADEX_AGENT_ACCESS_TOKEN` is a strong, unique workstation-only lab credential, at least 32 printable non-space characters. Generate and save it directly in a password manager or private editor. Enter only this lab token in the local unlock form. The server returns an HTTP-only, same-site cookie valid for 30 minutes. Provider keys stay on the server.
- `TRADEX_AGENT_SEC_USER_AGENT` identifies your organization or project and includes a real contact email for SEC fair access. This is not an SEC API key.

Once paid use is approved, add these settings to the existing file.

```dotenv
TRADEX_AGENT_EXTERNAL_AUTHORIZED=true
TRADEX_AGENT_OPENAI=true
TRADEX_AGENT_TWELVE_DATA=true
TRADEX_AGENT_OPENAI_MODEL=gpt-5.6-luna
TRADEX_AGENT_OPENAI_BUDGET_USD=0.25
TRADEX_AGENT_RUN_USD=0.25
TRADEX_AGENT_DAILY_USD=1
TRADEX_AGENT_MARKET_CREDITS_PER_MINUTE=1
TRADEX_AGENT_MARKET_CREDITS_PER_DAY=15
```

Run `npm run dev -- --hostname 127.0.0.1 --port 3000` from the repository root. Stop the offline QA server first if it owns port 3000. Open **Live Research**, unlock with the separate lab token, select **AAPL**, choose a date range and strategy, then click **Start analysis**. Selecting the mode or unlocking makes no provider requests. Keep the server bound to loopback and use the workstation directly.

### Live inputs and evidence

Twelve Data receives one bounded, cached Nasdaq daily time-series request per uncached range. Dates are New York trading dates. The user selects 110–520 calendar days ending before today in New York. The server requires at least 80 valid bars and caps results at 400. It checks the ticker, XNAS, USD, daily interval, time zone and common-stock type. Exact duplicate bars collapse and conflicting duplicates fail. Weekday gaps are listed and may include exchange holidays. Extended gaps or stale-cache coverage block the backtest. Prices request split-only adjustment, with no dividend reinvestment, tax, fractional shares or liquidity model. The application never fills missing prices. The source timestamp is the newest included completed bar, not an intraday quote. The latest close is displayed separately from the research cutoff. [Twelve Data time series](https://twelvedata.com/docs/market-data/time-series)

The existing Twelve Data shared cache, transport and rate controls remain in use. The lab further limits uncached daily-history requests to the configured caps, defaulting to one credit per minute and 15 per UTC day per local process. The provider remains authoritative about plan entitlements, account-wide usage and throttling. The prototype does not automatically discover the subscription tier. Configure caps within the actual account limits. [Twelve Data time series credit cost](https://twelvedata.com/docs/market-data/time-series)

The SEC adapter verifies CIK and ticker against retrieved submissions. It queries SEC Company Facts and can fetch a dated 10-K, 10-Q or 8-K excerpt. It shows each observed fact with the retrieved URL, filing date and accession. Financial periods are compared only when durations and year-over-year dates are comparable. Filings after the exploration cutoff are excluded. This initial adapter uses the recent submissions index, not the older paginated archive. SEC requests are bounded, cached in memory and paced below the fair-access maximum. There is no licensed news feed or general web-search tool. [SEC EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) · [SEC fair access](https://www.sec.gov/about/developer-resources)

### Model-backed agents and tools

| Agent                   | Available tools and handoffs                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opportunity Screener    | `get_screening_indicators`, `get_price_history`, `get_data_freshness`, `get_volume_statistics`. Explains the binding deterministic screen and score. One selected stock per run |
| Technical Analyst       | `calculate_indicators`, `get_price_history`, `run_strategy_backtest`. Reuses TradeX indicators and adds SMA 200, EMA 12/26 and MACD 12/26/9 where the history supports them     |
| Company Research        | `get_sec_filings`, `get_company_financial_facts`, `get_filing_excerpt`. Requests filings and financial facts in its chosen order and may inspect a bounded excerpt              |
| Independent Risk Review | `get_agent_evidence`, `get_risk_metrics`, `get_backtest_metrics`. Receives verified analyst handoffs and both backtest outcomes before making an assessment                     |
| Research Director       | `get_agent_evidence`, `get_risk_review`, `get_backtest_metrics`. Classifies the evidence with risk constraints and counterarguments retained in the report                      |

Each agent makes its own Responses request with a strict tool schema. Tools run server-side and the model receives their results by call ID. The final model schema carries an assessment, uncertainty, retrieved evidence IDs and known missing-evidence IDs. The report renders the corresponding verified text, not free-form factual claims authored by the model. The director cannot alter ranking, indicator values, source URLs, simulation output or hard risk rules. The UI shows live tool names, status, timings, findings, source dates, and provider-reported token counts. Reports, call IDs, retry state and traces stay in memory for up to 15 minutes for retry. Provider or evidence failure can yield a partial report. Missing market data stops the run without substitute prices. One failed or canceled stage can be retried while its session is valid. Completed stages and the validated market snapshot are reused.

A chronological first 70% is used for research and exploration, with at least 60 bars. The remaining bars are reserved for holdout. The user fixes SMA 10/30 or EMA 12/26, commission and slippage at the start. TradeX runs both windows through its existing engine with next-open simulated fills. The live report locks those same settings for the interactive backtest. The risk reviewer receives the deterministic outcomes before the director runs. The prototype does not optimize on the holdout. Reviewing repeated runs against the same dates still reduces the independence of that evaluation.

### Cost and connectivity

The published default is GPT-5.6 Luna. Account-specific access is established by the approved Responses probe, not inferred from key presence. The server supports the reviewed model allowlist and reads `TRADEX_AGENT_OPENAI_MODEL`, falling back to existing `OPENAI_MODEL` and then the default. Use a separate project budget or credit limit where available. [GPT-5.6 Luna and pricing](https://developers.openai.com/api/docs/models/gpt-5.6-luna) · [Function calling](https://developers.openai.com/api/docs/guides/function-calling)

A study permits one active local run, four Responses calls per agent attempt, and at most 20 total calls including retries. Each call caps output at 750 tokens, caps serialized input at 12,000 bytes, and reserves a conservative 14,000 input tokens. The worst-case local reservation is about USD 0.089 per run. The default experiment is capped at USD 0.25, with independently enforced per-run and UTC-day ceilings. An unknown charge retains its reserved slot. The reservation files under the ignored `.cache/tradex-agent-lab/live-v1/` persist across local restarts. Leave them in place. The estimate uses the reviewed standard rates with conservative input accounting, and it can differ from provider billing. No automatic model retries, browsing or model tools with financial or brokerage authority.

After approval, the narrow connectivity check is `node --import tsx scripts/agent-provider-probe.mjs --approved-one-request-per-provider`. It sends one Twelve Data AAPL historical request for up to five completed daily bars and one OpenAI response capped at 32 output tokens, without retrying. The probe does not start an agent study. Full live testing requires separate approval.

### Optional n8n

The existing fixture workflow JSON is preserved. For a native n8n instance on the same host, duplicate its HTTP node and point the copy to `http://127.0.0.1:3000/api/agent-preview/live`. Configure a private n8n Header Auth credential for `Authorization: Bearer <local-lab-token>`, add `X-TradeX-Agent-Lab: 1`, and send JSON with `action: "start"` and an `input` containing `symbol`, `start`, `end`, `minimumMomentum`, `maximumVolatility`, `strategy`, `fee` and `slippageBps`. Use the JSON response and a timeout above 100 seconds. Disable persisted execution data as needed for your local environment. n8n cannot access the paid endpoint without the lab credential and enabled server configuration. Runtime execution inside n8n has not been verified.

### Live Research upgrade verification

| Check | Result |
| --- | --- |
| Application tests | 172/172 passed, including 10 live-pipeline tests with mocked provider responses |
| Local database-tool and PostgreSQL security checks | 8/8 and 26/26 passed. Zero remote database connections |
| Build, ESLint, TypeScript and Git diff check | Passed |
| Route smoke and access isolation | 30 existing route checks, 15 production isolation checks and 14 local development checks passed. The paid API returned 401 for an anonymous request with the mock server enabled, 403 on the default local server, and 404 in production |
| Browser acceptance | All five stages completed with mocked Twelve Data, SEC EDGAR and OpenAI responses. Verified tool handoffs, cited findings, inspectable daily bars, exploration and holdout, and widths of 390, 768 and 1440 px. The deliberate anonymous denial produced the expected 401 console entry. No page exceptions or external browser requests |
| Browser bundle scan | 56 generated client chunks checked. Zero configured private value or server-only lab flag matches |
| Real provider probes and full live AAPL research | Pending explicit approval. No metered requests dispatched during implementation |

---

## Original offline MVP

The following section records the prior fixture milestone. For live configuration and the current authenticated endpoint, use the setup above.

Open [the local Research Lab](http://127.0.0.1:3000/agent-preview). From the repository root, start it with `npm run dev -- --hostname 127.0.0.1 --port 3000` if the existing server is stopped. The default lab runs with synthetic bars, archived company evidence and deterministic mock reasoning. It has no Supabase dependency, account data, or brokerage connection.

## Workflow and data

1. **Market Scanner.** **Find opportunities** runs just this stage. It validates 60–400 ordered daily bars per symbol and screens the fixed AAPL, TSLA and NVDA universe. The UI exposes minimum 20-bar momentum and maximum 20-bar annualized volatility. The published score uses momentum, SMA20/SMA60 percentage gap, volatility and capped relative volume. Missing volume is omitted from the score. Ranking is confined to the selected symbols.
2. **Technical Analyst.** **Start analysis** runs all five stages. It reuses the TradeX technical snapshot and the Algo Preview EMA calculations. The report shows trend, momentum, moving averages, RSI, ATR, volume, volatility, support, resistance, conflicting measurements and invalidation levels. Mock reasoning selects and orders computed evidence for a concise explanation.
3. **Research Analyst.** A typed adapter can return earnings, fundamentals, filings, licensed news or web evidence. The implementation ships dated local copies of a few facts from official company releases. They are shown only when published by the screening cutoff. Current news, filings and financial context remain unavailable. [Apple FY2025 Q4](https://www.apple.com/newsroom/2025/10/apple-reports-fourth-quarter-results/) · [Tesla Q3 2025](https://ir.tesla.com/press-release/tesla-releases-third-quarter-2025-financial-results) · [NVIDIA FY2026 Q2](https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-second-quarter-fiscal-2026)
4. **Risk Analyst.** Calculates price drawdown and annualized volatility. Stale data, volatility above 65% or drawdown above 45% block backtest handoff. The report separately covers missing catalysts, single-stock concentration, liquidity assumptions, whipsaw, fees and slippage. Reasoning can only select concerns from the evidence supplied to it.
5. **Research Coordinator.** Reconciles the evidence and limitations in a deterministic report. It offers validated SMA 10/30 and EMA 12/26 crossover templates for eligible candidates. Selecting a ticker opens its report, source links and test controls.

The fixtures take different fixed-length samples of the existing generated Algo Preview bars. The default screening window demonstrates bullish AAPL, neutral TSLA and bearish NVDA. Those classifications are computed from the fixture series. The samples have different cutoffs, so the ranking is a workflow demonstration and should not be interpreted as a cross-sectional market snapshot. The disclosures are real archived releases. They are contextual evidence independent of the generated price paths.

The optional Twelve Data adapter reuses the existing daily history cache, in-flight deduplication and rate limits. It requests at most three symbols per run and skips the current UTC daily bar. It labels the output as historical, displays the last bar date and retrieval timestamp, and marks the result stale if the provider cache is stale or the last bar is more than seven calendar days old. Missing or invalid data excludes the affected symbol. Any future delayed or live feed must label its entitlement, timestamp and delay separately. No delayed/live price feed is implemented.

## Backtest and holdout

The first 70% of each series, with a minimum of 60 bars, drives screening and exploration. The remaining chronological segment is available for a holdout when it has at least 20 bars and the selected long period fits the warmup. After an exploration run, the holdout uses its last successful settings with fresh capital. Earlier bars warm up indicators only. Each signal uses a closed-bar prefix and eligible orders fill at the next open under the existing long-only, whole-share simulation. The display includes equity, return, drawdown, round trips, fees, open shares, benchmark and order history. Testing many settings against the same holdout compromises its independence.

## Local execution and authorization

The server streams actual stage events to the browser. The fixture-only JSON mode supports local workflow consumers. Reports stay in page memory. The workflow has a 45-second run deadline, bounded adapter waits, cancellation on disconnect and per-stage timings and source IDs. One run is admitted per Next.js server process. Unavailable reasoning and per-symbol failures leave validated evidence usable when possible. The server rejects unsupported input, malformed OHLCV, source mismatches, future-dated facts and model evidence IDs that were never supplied.

Both entry points require development mode and a loopback Host. Hosted Vercel/Netlify mode and mismatched forwarded hosts are rejected. The request additionally requires JSON and a lab header, with browser origin checks. Bind Next.js to loopback and avoid exposing it through a tunnel, LAN listener or reverse proxy. Loopback confines the prototype to a trusted workstation. It provides no account-level authentication. The original authenticated forecast route keeps its own entitlement and quota enforcement.

## OpenAI and cost configuration

Paid requests remain disabled. After explicit approval, use a dedicated local OpenAI API project/key and confirm model access and API billing. ChatGPT subscriptions do not establish API credit. Keep the key in the ignored repository-root `.env.local`. Use the following local settings, then restart the loopback development server.

```dotenv
TRADEX_AGENT_EXTERNAL_AUTHORIZED=true
TRADEX_AGENT_OPENAI=true
TRADEX_AGENT_OPENAI_MODEL=gpt-5.6-luna
TRADEX_AGENT_OPENAI_BUDGET_USD=0.05
```

The example starts at an estimated **two reserved runs**. The server reserves about **$0.023625** per run before it can make a model call. It accepts a budget up to **$2**, caps the experiment at 30 runs (about $0.71 total reserved at current configured rates), and uses atomic exclusive files in the ignored `.cache/tradex-agent-lab/experiment-1/` to preserve reservations across restarts. Failed and canceled runs retain their reservation to account for ambiguous charges. Keep those files for the experiment. Each run permits at most nine serial model requests, 6,000 UTF-8 bytes per payload, 500 output tokens per request and no retries or tools. The server reports known input/output tokens and a conservative estimate for attempts with missing usage. Actual billing can differ due to provider accounting or pricing changes.

The default model is GPT-5.6 Luna. The allowlist also accepts `gpt-5.4-nano-2026-03-17` while that model is available. Unknown model rates fail closed. The Responses API uses `store: false` and strict structured output. It returns only IDs of supplied evidence. The application renders the original validated statements, so model-generated facts, prices, citations and strategy code cannot enter the report. SDK tests use injected transport. The live API was not exercised. [GPT-5.6 Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna) · [GPT-5.4 nano](https://developers.openai.com/api/docs/models/gpt-5.4-nano) · [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)

Twelve Data is a separate opt-in. After explicit approval, set `TRADEX_AGENT_EXTERNAL_AUTHORIZED=true` and `TRADEX_AGENT_TWELVE_DATA=true`, with the existing server-side `TWELVE_DATA_API_KEY`. Leave AI off to test historical bars with mock reasoning. Leave Twelve Data off to exercise OpenAI with synthetic prices. The UI explicitly identifies each selected source. None of these settings is required for the demonstration.

## n8n workflow

Import [the local fixture workflow](./agent-preview/tradex-research-lab.n8n.json) into a locally running n8n instance on the same host. Start TradeX bound to `127.0.0.1:3000`, open the workflow, and select **Execute Workflow** manually. The HTTP node posts to the loopback JSON handler, which accepts fixture mode only. TradeX runs all five stages and validates the pipeline inputs. The final n8n Code node validates the report before returning it. An HTTP or validation error stops the workflow. The JSON contains no credentials, webhook, scheduling or order operations. The Code node is static and supplied with the workflow, and it never executes model output. Docker and n8n were unavailable here. The TradeX endpoint and validator were checked locally as described below. Import and execution inside n8n remain unverified.

Run n8n natively on the same host for this workflow. In a container, `127.0.0.1` would refer to the container. An authenticated container network design would require a separate review. The Sustainable Use License allows qualifying internal use and limits distribution or providing the software to others. Obtain written licensing guidance from n8n before embedding it in TradeX or making customer-facing automation available. [Workflow import](https://docs.n8n.io/build/manage-workflows/export-and-import.md) · [n8n license](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)

## IBKR paper integration specification

- **Connection choice.** A first-party paper pilot can use the official socket TWS API through Trader Workstation or IB Gateway on a dedicated, access-restricted server. IBKR Web API has a different session and authorization model and offers an integration path for customer-authorized accounts. Evaluate the access route with IBKR before choosing a commercial implementation. [TWS introduction](https://www.interactivebrokers.com/docs/tws-api/doc/introduction) · [Web API](https://www.interactivebrokers.com/campus/ibkr-api-page/webapi-doc/)
- **Account and authentication.** Provision a paper account using the official IBKR flow. For individual Web API use, IBKR documents a funded and fully opened IBKR Pro account even when accessing its associated paper account. Authenticate directly with IBKR. Map the verified account identifier and environment to the authorized TradeX user server-side, and fail closed if the connection or selected account cannot be verified as paper. Store authorized session material securely and design explicit renewal, reauthentication and reconnect procedures. [Paper accounts](https://www.interactivebrokers.com/support/faq/content/open-paper-trading-account-37128282) · [Web API access](https://www.interactivebrokers.com/campus/ibkr-api-page/webapi-doc/)
- **Market history and limits.** Resolve contracts to verified IBKR identifiers and entitlement-check the exchange feed. Carry timestamp, session and real/delayed/historical labels. Cache allowed history, enforce per-session and endpoint pacing, and stop on throttling or an expired session. The Web API documents a general 10 requests per second per authenticated session plus lower limits on selected endpoints. TWS small-bar history has additional pacing and availability restrictions. Consult market-data licensing before redistribution. [IBKR market data limitations](https://www.interactivebrokers.com/docs/tws-api/doc/md/market-data-limitations) · [TWS pacing](https://www.interactivebrokers.com/docs/tws-api/doc/pacing-limitations) · [Web API pacing](https://www.interactivebrokers.com/campus/ibkr-api-page/webapi-doc/)
- **Paper order lifecycle.** Keep the deterministic TradeX backtester for research. A future separately approved server adapter would accept only validated paper intents behind an explicit user confirmation and risk checks. Verify the account again before each submission. Persist an idempotency key, map broker order identifiers, surface any IBKR confirmation prompt, and reconcile status, fills, partial fills and cancellations on reconnect. Keep the account disabled when reconciliation is ambiguous. IBKR paper fills are simulated and have limitations. [Order replies and sessions](https://www.interactivebrokers.com/campus/ibkr-api-page/webapi-doc/) · [Paper simulation limits](https://www.interactivebrokers.com/support/faq/content/limitations-paper-trading-account-35807733)
- **Vendor approval.** Obtain IBKR Compliance and legal approval and confirm the supported authorization flow before any SaaS integration. The published third-party onboarding section currently directs vendor applicants to OAuth 1.0a. Reconfirm regional registration and redistribution requirements with IBKR. This MVP has no broker API client, account access or order routing. [IBKR third-party access](https://www.interactivebrokers.com/campus/ibkr-api-page/webapi-doc/)

## Three-minute demonstration

1. **0:00–0:40** Open the lab and click **Find opportunities**. Expand **Ranking methodology** and show the measured score components. Change minimum momentum to 30% to demonstrate the empty state, then restore −20%.
2. **0:40–1:25** Click **Start analysis**. Open AAPL and follow the source from the earnings disclosure. Switch to NVDA to show bearish technical evidence and the missing-context disclosures.
3. **1:25–2:25** Select AAPL, choose **EMA 12/26**, and click **Run backtest**. Inspect the equity and order history. Switch **Window** to **Chronological holdout** and run with the locked settings.
4. **2:25–3:00** Compare exploration and holdout dates, return, fees and drawdown. Point out that the price paths and fills are simulated. Show that OpenAI and Twelve Data are disabled.

## Verification

Executed November 13, 2026.

| Check                                    | Result                                                                                                                                                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complete application suite               | 162/162 passed, including 19 new lab tests                                                                                                                                                                                                              |
| Existing database-tool tests             | 8/8 passed, with no remote connection                                                                                                                                                                                                                   |
| Existing PostgreSQL security suite       | 26/26 passed on isolated loopback PostgreSQL 17.10. Zero remote connections and zero real provider calls                                                                                                                                                |
| TypeScript, ESLint and production build  | Passed                                                                                                                                                                                                                                                  |
| Original routes and production isolation | 30 original smoke checks and 13 preview isolation checks passed. The lab page and API return 404 in Production, including spoofed loopback host tests                                                                                                   |
| Local lab API                            | 13 checks passed. Includes gated providers, origin and size checks, real streamed fixture output, and the n8n HTTP body plus static result validator                                                                                                    |
| Browser                                  | Scan-only, universe changes, empty state, cancel/retry, all five stages, citation link, EMA exploration and locked holdout passed. No document overflow at 390, 768, 1024 or 1440 px. Zero browser errors and external browser requests during that run |
| Secret and repository checks             | 55 client JavaScript chunks scanned across production and development. Zero configured private-value matches and zero server-only lab flag matches. Git diff check passed. No staged files or new commits                                               |

In the browser, the AAPL EMA 12/26 holdout ran from November 12, 2025 to March 25, 2026. With the default virtual capital, allocation, fee and slippage, it computed $108,370.01 ending equity, 8.37% return, 4.86% drawdown and $3.00 fees. These are synthetic test results.

Local screenshots are under the ignored folder `output/playwright/agent-preview/` as `desktop.png`, `mobile.png` and `holdout.png`. Source changes are confined to the new lab routes, components, modules, tests and documentation. The existing application source, database migrations and Algo Preview engine were preserved. Next.js regenerated its development type reference during the build and restart.

Live OpenAI and Twelve Data calls, n8n execution inside n8n, an authenticated remote Supabase session and any IBKR connection remain unverified. No hosting, remote database, payments, notifications, brokerage account or Git remote was changed.
