# TradeX Algo Trading Preview

Local demonstration: **http://127.0.0.1:3000/algo-preview**. This module is an isolated synthetic paper simulator, not real order routing. No login, database, market-data key or paid API is required. Existing TradeX research, accounts, subscriptions, admin authorization and workspace code are not modified.

## Implemented experience

- AAPL, TSLA and NVDA each use 320 deterministic, generated OHLCV business-day candles. Fixed seeds and explicit trend/reversal/range/volatility regimes; no actual historical prices or performance. Weekends omitted; real exchange holidays/corporate actions are not modeled.
- SMA and EMA crossover strategies, editable periods/capital/cash allocation/fee/slippage. Validation rejects impossible periods and nonfinite/out-of-range money/settings.
- TradingView Lightweight Charts 5.3.0 candlesticks, moving averages, crosshair OHLCV, zoom/pan, follow/fit and execution markers. Separate account/benchmark equity chart.
- Start/Pause/Resume/Reset, single-candle step, three replay speeds and end-of-series completion. One timer, functional state updates and unmount cleanup prevent overlapping replay loops.
- Actual queued/filled/rejected/canceled paper orders, long-only whole shares, fee-inclusive buying power, cash/holdings, entry cost, unrealized/realized P&L, marked equity/return and order history.
- Backtest uses the same `advanceRun` function as replay. Up to five configuration comparisons retained in memory. Refresh/navigation resets this session; no durable or production account persistence is claimed.
- Closed trades/wins/losses/breakeven/win rate, equity drawdown, total fees, average realized P&L and profit factor. No trades => unavailable win rate/profit factor, not fabricated success.

## Execution and accounting assumptions

Indicators use only available closed-candle prefixes. Short moving average crosses above long => BUY if flat; crosses below => SELL if holding. Warmup displays `longPeriod` candles before replay starts. Flat-to-flat sell signals and repeated same-direction trends do not place duplicate orders.

An order is queued at signal close and can fill only on the following candle's open. BUY price = open × (1 + bps/10,000); SELL price = open × (1 − bps/10,000). Fill prices round to four decimals. Sizing allocates the chosen percentage of available cash INCLUDING the fixed per-fill fee; shares round down. Cash/gross values settle to cents. Buys require enough cash, sells close owned shares only. No leverage, margin, shorts, borrowing, liquidity/volume model or real execution latency.

Entry cost includes its buy fee. Realized P&L = sale proceeds minus exit fee minus entry cost. Unrealized P&L = position marked at current close minus entry cost. Equity = cash + shares × current close. Open positions remain open at dataset end; their value is marked, not presented as realized profit. Final-close signals cannot fill without another bar and are canceled. Each order ID is deterministic/unique within a run.

Buy-and-hold invests all affordable initial capital at the first replay candle open under the same fee/slippage/whole-share assumptions, then remains open. Changing the long period changes warmup/start date, so comparisons can cover different replay windows; inspect those assumptions rather than infer investment performance. Synthetic results are not predictive and are not optimized/rigged to guarantee a profit.

## Boundaries and architecture

- `app/algo-preview/page.tsx`: async server gate using headers and `algoPreviewAllowed`; normal Production always returns not-found, even with spoofed localhost Host or existing isolated-demo setting. Hosted development is rejected. No production-enable flag is introduced; enabling a hosted preview later requires explicit reviewed changes.
- `lib/algo-preview/access.ts`: development + loopback only, no changes to the original `TRADEX_DEMO_DEPLOYMENT` behavior.
- `lib/algo-preview/data.ts`: deterministic market fixtures.
- `lib/algo-preview/strategy.ts`: SMA/EMA and closed-candle signal generation, independent of accounting/UI/providers.
- `lib/algo-preview/engine.ts`: validated run lifecycle, private paper execution adapter, account valuation, chronological replay/backtest and metrics; separate functions own execution/accounting responsibilities.
- `lib/algo-preview/types.ts`: shared pure data contracts.
- `components/algo-preview/terminal.tsx`: controls/session/comparison UI; `charts.tsx`: chart lifecycle; `terminal.module.css`: route-scoped responsive styling.
- `tests/algo-preview.test.ts`: deterministic math, no-lookahead/fills/accounting, lifecycle, replay equality, invalid/zero-trade and isolation tests.
- `package.json` / lock: only the chart dependency and its transitive package added to the existing dependency state; no unrelated update/automatic audit fix.

All module imports are local math/fixtures/chart/UI. There is no fetch, broker adapter, backend route, webhook, order-routing service, environment secret or subscription mutation in this feature. The local QA server additionally blanks provider/service keys and blocks app fetches outside loopback. No Supabase project was resumed or queried for this implementation.

## Three-minute team demonstration

1. **0:00–0:25:** Open `/algo-preview`. Point out SYNTHETIC DATA / PAPER ONLY / LOCAL PREVIEW. Leave AAPL, SMA 10/30, USD 100,000, 90% sizing, USD 1 fee and 5 bps slippage.
2. **0:25–0:55:** Click **Run backtest**. Show computed orders, fee-aware cash/equity, open position, drawdown, closed-trade win rate and benchmark. Point out realized P&L can differ from total P&L because the final position remains open.
3. **0:55–1:25:** Change Short period to **5**, Long period to **20**, then click **Run backtest**. Scroll to **Compare backtests**; both configurations and their different computed outcomes remain.
4. **1:25–2:00:** Restore **10/30** (edits reset the run). Set **Normal · 120 ms**, click **Start bot**. Within approximately eight seconds the default series produces a buy and sell. Their fills follow signal-close dates by one candle. Use **Pause** to inspect stationary balances/history; click **Resume bot**.
5. **2:00–2:30:** Choose **Fast · 35 ms** to finish; show automatic completion. Use **Follow replay** off + drag/scroll to explore; **Fit chart** restores view. **Reset run** restores capital/timeline; **Step candle** advances exactly one bar.
6. **2:30–3:00:** Reset if paused, select **TSLA** or **NVDA**, optionally **EMA crossover**, then **Run backtest**. Explain the data/strategy differences. End by stating brokerage integration is future work and no actual money/orders were involved.

Default AAPL SMA 10/30 first BUY signal occurs at index 60, fills index 61; first SELL signal index 89, fills index 90. These indices are calculated from the fixture/strategy, not preset execution records. Normal replay starts at index 29. RSI strategy and real feeds/broker connectivity are intentionally deferred; no inactive/fake RSI control is shipped.

## Future IBKR paper integration

Keep `strategy.ts` as a pure signal producer. A separately authorized SERVER interface would authenticate users, apply plan/risk checks and durable idempotency, obtain verified market bars and route approved paper intents through an official IBKR paper gateway/client. Replace the private paper execution boundary with broker acknowledgments/fills; reconcile partial fills/cancels/rejects and account positions from broker events rather than assuming the browser's next-open simulation. Add durable jobs/auditing, market calendar/timezones, credentials management, risk/position limits, reconnect/reconciliation and paper-only fail-closed switches before any real account discussion. Do not expose broker credentials or routing in this client. No IBKR connection, credentials or actual order service is included here.

## License / attribution

TradingView Lightweight Charts™
Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/

Lightweight Charts 5.3.0 is Apache-2.0 licensed. The chart's attribution logo/link remains enabled; the UI footer and source include attribution. Installed license: `node_modules/lightweight-charts/LICENSE`; upstream notice: https://github.com/tradingview/lightweight-charts/blob/v5.3.0/NOTICE . This chart library is not an integration with TradingView alerts, brokerage accounts or paid market feeds.

## Validation

Actual final results are recorded below after production-isolation checks. Screenshots and private test artifacts belong in ignored `output/playwright/algo-preview/` and `.tools/algo-preview/`, not source control.

### Executed final validation — November 11, 2026

| Check | Actual result |
|---|---|
| Complete automated suite | **143/143 PASS**, including 18 new Algo Preview tests and all 125 existing regressions |
| SMA/EMA maths and crossover/no-lookahead | PASS; deterministic generated candles, warmup, actual crossovers, next-open fills, fee-inclusive accounting, zero-trade/invalid/insufficient-cash cases |
| Replay/backtest equivalence | PASS across all three tickers, both SMA/EMA and three parameter/cost sets; browser timed replay also reproduced default backtest equity |
| Lifecycle | PASS: pause freezes timeline/account, resume continues, duplicate start disabled, reset/step/complete/unmount tested |
| TypeScript / ESLint | PASS / PASS |
| Production build | PASS, Next.js 16.4.3, private/provider keys blank, non-loopback app fetch blocked |
| Existing route regression | **30/30 PASS**: original public/protected/unknown-route behavior retained; no authenticated DB claim |
| Production preview isolation | `/algo-preview` and preview query return 404, including spoofed localhost Host/X-Forwarded-Host; existing six `/demo` paths still 404 in normal Production |
| Browser acceptance | PASS: changing periods/ticker/strategy/capital/sizing/fees/slippage changes calculated results; comparisons/clear, validation, full replay, pause/resume/reset/step, chart crosshair/zoom/pan/fit and navigation cleanup exercised |
| Responsive layout | No document-level overflow at 390, 768, 1366 and 1440 px; desktop/mobile screenshots visually inspected. Tables scroll within their containers |
| Browser console / resources | Fresh final browser: zero errors/warnings; checked preview resources all loopback, zero external resources |
| Production dependency audit | npm audit --omit=dev: zero vulnerabilities. Dev-inclusive advisory notice is outside the production dependency set; no unrelated automatic fix/update was performed |
| Client credential scan | 67 production/development client chunks scanned; zero exact configured private-secret matches; no values printed |
| Git | diff --check PASS; nothing staged/committed/pushed. Existing tracked edits outside package.json/lock retain their initial diff statistics; feature edits are new scoped files |

Browser evidence is local synthetic acceptance, not a real brokerage, Supabase, paid-market or external-AI test. The existing Dev database remains offline/unaccessed and original authenticated real-DB acceptance was not repeated. Auth/security/subscription/research source was not edited for this feature.

The final server is running on **127.0.0.1:3000** with the browser reset to AAPL/SMA 10/30, USD 100,000, 90% allocation, USD 1 fee, 5 bps and Normal replay speed. User session/OS lifetime determines how long this local process remains available. To restart, run `npm run dev -- --hostname 127.0.0.1 --port 3000`; the preview itself has no external calls. The isolated QA launcher in `.tools/algo-preview/start.mjs` additionally blanks paid/service keys and blocks external app fetches; do not commit QA artifacts.

Screenshots (ignored):

- `output/playwright/algo-preview/04-desktop-final.png` — completed backtest and calculated execution history/comparisons.
- `output/playwright/algo-preview/03-mobile-backtest.png` — 390px layout.
- `output/playwright/algo-preview/05-desktop-ready.png` — final ready-to-start viewport.

All P0 and P1 demonstration functionality requested is implemented. EMA is included; RSI and live/provider/broker integration remain deferred. No dead RSI/provider controls or production-enable switch is exposed. No remote service, account, notification, payment, migration, Vercel project, VPS or real financial order was touched.

Development dependency audit detail: full npm audit reports seven MODERATE advisories through development lint tooling (`minimatch` / `typescript-eslint` family). Production-only audit remains zero. No automatic dependency/security upgrade was applied outside the requested chart addition. Review these tooling advisories in a separate scoped dependency update; they are not evidence of a paid/provider or broker connection in this preview.

Final direct HTTP check: `/algo-preview` returned 200 on loopback port 3000. Branch remains feat/ai-comparison-live-admin, HEAD 1ac3db419c58856e88d83a4624c277dc8bfeb67b, zero staged files. No commit or push.
