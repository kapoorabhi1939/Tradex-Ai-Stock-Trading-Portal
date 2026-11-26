# TradeX live discovery results

**Run completed November 14, 2026 (IST).** Open [the local lab](http://127.0.0.1:3000/agent-preview), select **Live Research**, unlock, then choose **Open latest discovery** to review the saved results without another provider call.

## Market discovery

Twelve Data confirmed Basic, eight credits per minute. The capacity check used one credit. Discovery dispatched five uncached history requests and reused one AAPL series. The lab used a five-credit ceiling, with no subscription change. Fourteen configured listings were unscanned. Each scored series ended November 11, 2026, with the common exploration cutoff on June 17, 2026.

| Rank | Symbol | Score | 20-bar momentum | Annualized volatility | Technical trend | Decision |
|---:|---|---:|---:|---:|---|---|
| 1 | JPM | 11.7642 | +12.77% | 23.18% | Bullish | Full research |
| 2 | AAPL | 0.0492 | −1.01% | 24.46% | Neutral | Full research |
| 3 | JNJ | −0.0236 | +1.83% | 20.04% | Bullish | Finalist only |
| 4 | NVDA | −9.7230 | −7.23% | 43.00% | Neutral | Below finalist cutoff |
| 5 | MSFT | −11.4911 | −9.23% | 37.46% | Neutral | Below finalist cutoff |
| 6 | XOM | −17.6910 | −13.42% | 28.99% | Bearish | Below finalist cutoff |

Score = 20-bar momentum percentage + 0.5 × SMA20/SMA60 gap percentage − 0.10 × annualized volatility percentage + 2 × the relative-volume deviation from 1, clamped to ±1 before multiplication. Missing volume contributes zero. Rank ties resolve by ticker. TradeX uses the 70% point in the shared dates as its common cutoff, then applies history coverage, screening and hard risk rules. Negative scores can qualify under the chosen thresholds. The screen compares a bounded set of stocks. [Twelve Data credit usage](https://support.twelvedata.com/en/articles/5713553-control-over-api-usage)

Unscanned due to the credit ceiling: TSLA, AMZN, GOOGL, META, AMD, AVGO, NFLX, BAC, V, MA, CVX, UNH, COST and WMT.

## OpenAI agent findings

`gpt-5.6-luna` authenticated through the Models API. The live Responses executions produced ten completed candidate stages and one comparative Coordinator. Evidence IDs below are keys in the saved UI trace.

| Agent | JPM | AAPL |
|---|---|---|
| Scanner | Bullish evidence. Cited the screen score, computed indicators and market history. | Mixed / neutral. Cited the same three categories. |
| Technical | Mixed / neutral. Cited indicators, screen score, historical observations and both strategy windows. | Mixed / neutral. Cited indicators, screen score and both strategy windows. |
| Company | Bullish evidence. Cited income, revenue, cash flow and a retrieved 10-Q excerpt. | Bullish evidence. Cited revenue, income and cash. |
| Risk | Mixed / neutral, material uncertainty. Cited hard rules, simulation assumptions, both backtests and technical metrics. | Mixed / neutral, material uncertainty. Cited technical and screening metrics, both backtests and hard rules. |
| Director | Mixed / neutral, material uncertainty. Cited score, technical indicators, income, revenue, cash flow and holdout. | Mixed / neutral, material uncertainty. Cited indicators, revenue, income, holdout and risk assumptions. |

The comparative Coordinator concluded **mixed / neutral evidence with material uncertainty**, citing both ranks and indicators, plus JPM's exploration and holdout. It preserved the quantitative rank. The actual trace records the inputs, returned tool evidence, validated output, timing and usage. The first Scanner attempts used the candidate pipeline's within-study rank wording. The shared ranking table is authoritative for the discovery ranks. New discovery runs pass the cross-stock rank into the Scanner.

Initial Risk responses failed structured output validation. Tightened the schema to returned evidence IDs and bounded list sizes, deduplicated repeated references, and resumed the failed work using the existing reports and price series. JPM required a smaller combined risk tool on its final attempt. Failed attempts remain visible. No completed stage or market lookup was repeated on resume.

## SEC evidence

The SEC adapter retrieved Apple and JPMorgan filings and Company Facts with records filtered to June 17, 2026. Apple's May 1 10-Q reported quarterly revenue of $111.184B and net income of $29.578B. JPMorgan's May 1 10-Q reported quarterly net income of $16.494B compared with $14.643B for the comparable prior-year period. The Company Research agent also retrieved a filing excerpt for each finalist. Licensed current news is unavailable. [Apple Company Facts](https://data.sec.gov/api/xbrl/companyfacts/CIK0000320193.json) · [JPMorgan Company Facts](https://data.sec.gov/api/xbrl/companyfacts/CIK0000019617.json)

## Historical simulation

Both finalists had 339 validated daily bars. The EMA 12/26 crossover used $100,000 virtual capital, 90% allocation, $1 per fill and five basis points of slippage. The exploration window was August 15, 2025–June 17, 2026 after warmup. The holdout was June 18–November 11, 2026. They used separate starting balances and unchanged settings.

| Symbol | Window | Ending equity | Return | Maximum drawdown | Closed trades | Fees |
|---|---|---:|---:|---:|---:|---:|
| JPM | Exploration | $96,126.32 | −3.87% | 16.29% | 5 | $11 |
| JPM | Holdout | $96,141.67 | −3.86% | 6.08% | 0 | $1 |
| AAPL | Exploration | $105,460.62 | +5.46% | 7.26% | 1 | $3 |
| AAPL | Holdout | $109,926.11 | +9.93% | 9.76% | 1 | $3 |

The JPM holdout had one filled buy and an open position marked to market. The simulations use next-open execution assumptions, omit dividends and do not predict future returns.

## Usage and review

The run used **47 Responses calls**, **59,414 input tokens**, **1,576 output tokens**, and **33 recorded tool calls**, including the failed attempts and targeted resumes. The conservative usage estimate was **$0.0167447**. The persistent reservation ledger retained **$0.2085625**, leaving **$1.7914375** of the enabled $2 experiment ceiling and about **$7.79** of the $8 authorization on the same conservative basis. Actual billing was not independently reconciled. The separate Models API read verified access. [GPT-5.6 Luna pricing](https://developers.openai.com/api/docs/models/gpt-5.6-luna)

The saved report is local and gitignored. Demo and single-ticker workflows remain available. To present the real run, open the saved discovery, expand **Ranking methodology**, compare JPM and AAPL, click **Inspect JPM research**, expand the Company and Risk trace cards, then scroll to the exploration and holdout outcomes. Use **Find opportunities** only when you want a new metered run.

## Acceptance checks

| Check | Result |
|---|---|
| OpenAI, Twelve Data and SEC | PASS. Actual model responses, six scored historical series and SEC evidence for both finalists |
| Automatic shortlist and historical backtests | PASS. Three finalists, two researched, separate exploration and holdout windows |
| Agent trace and candidate comparison | PASS. Both saved reports inspected at 1440, 768 and 390 px after fixing duplicate trace keys. No horizontal document overflow, client errors or remote browser traffic during the final run |
| Automated regression and isolated build | PASS. 175 tests, TypeScript, ESLint, production build and Git diff check |
| Original route and production isolation | PASS. 30 original smoke checks and 17 preview isolation checks. Discovery returned 401 without local authorization and 404 under a production build, including with a spoofed loopback host |
| Scope | PARTIAL for the full universe. 14 symbols were left unscanned under the configured credit cap. A fresh all-20 run, n8n and authenticated remote Supabase sessions were outside this verification |

The [rankings screenshot](../output/playwright/agent-preview/real-discovery-rankings.png) and [comparison screenshot](../output/playwright/agent-preview/real-discovery-comparison.png) show the real saved run.
