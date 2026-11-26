# Tradex AI

Tradex is a dark-first market research and portfolio workspace built with Next.js, Supabase Auth/Postgres and server-side Twelve Data. The repository root is the active application. Historical frontend/backend/prototype directories are reference only.

## Local development

Run the maintained application from this repository root with Node.js22+ and npm. Do not start the reference frontend/backend on the same port. The new Python Strategy Lab is a fixed subprocess, not the historical Python API server.

1. Install root dependencies with npm ci when setup is needed. Preserve any existing private configuration and uncommitted work.
2. Create .env.local privately from blank .env.example only if it does not already exist. Never print or commit credentials.
3. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for the explicitly approved development project. TWELVE_DATA_API_KEY enables real market data. OPENAI_API_KEY / OPENAI_MODEL and ANTHROPIC_API_KEY / ANTHROPIC_FORECAST_MODEL are optional and server-only. Secured external stock forecasts additionally require the privately configured SUPABASE_SERVICE_ROLE_KEY and hardening RPCs; without them generation fails closed and Tradex's own forecast remains independent.
4. The current database contract has six additive migration sources listed below. Check actual approved Dev history before any setup. The existing Dev reports record them already applied; do not replay them or run an untargeted migration push. Any new remote migration, test-account creation or role assignment needs separate explicit approval.
5. Administrative authorization is UUID-based user_roles through tradex_is_admin(), checked server-side and again by database policies/RPCs. Do not seed an obsolete email allowlist or expect TRADEX_ADMIN_EMAILS to authorize the current app.
6. Run `npm run dev:local -- --verify` for the guarded review server at http://127.0.0.1:3000. It uses real TradeX Dev authentication, blocks external provider traffic, keeps the isolated demo off, and disables outbound notifications/payments/trading in the child process. It does not change .env.local. For deliberately authorized provider use, `npm run dev:local` retains configured adapters and budgets. Stop the existing server before starting another; the launcher never kills an unknown port owner.

The approved development target is xukxyovhsfwpqpzlhsml. Production database access, migrations, commits, deployments, live notifications, payments and trading are not part of local consolidation. See docs/TRADEX_COMPLETE_FEATURE_AUDIT.md and docs/TRADEX_ROUTE_AND_NAVIGATION_MAP.md for the complete current application; older phase reports are historical.

The migration sources, in dependency order, are:

- 202609100001_tradex_mvp.sql
- 202609160001_tradex_v2.sql
- 202610070001_admin_roles_daily_calls.sql
- 202610200001_login_notification_outbox.sql
- 202610270001_editorial_support.sql
- 202610280001_ai_security_hardening.sql

Read-only Dev tooling is target-pinned in scripts/dev-db.mjs. Schema/security acceptance is separate from authenticated runtime acceptance. The PGlite/mock Auth service, when explicitly used for isolated QA, does not establish a genuine Supabase sign-in.

Public signup uses real Supabase email/password authentication and every new account receives a Free membership. Email delivery/redirect/recovery acceptance is separately reported; paid checkout is not implemented and no login bypass is supplied.

For Python computation, use the existing repository virtual environment when present. Initial setup is python -m venv .venv, then .venv\Scripts\python.exe -m pip install -r python/requirements.txt. Verify with .venv\Scripts\python.exe -m pytest python/tests -q. TRADEX_PYTHON_EXECUTABLE optionally selects a trusted interpreter. No separate Python HTTP server is required. See python/README.md for fixed strategies, bounds and future Linux packaging.

Use explicitly labeled saved/fixture research modes for no-cost local demonstrations. Merely possessing an API key does not authorize a new paid run. Keep Research Lab external authorization switches off until separately approved. A configured core stock forecast can request a paid model result on cache miss, so no-paid QA must use the parent's guarded test process/configuration. No API key values belong in startup commands or reports.

## Commands

- npm run dev:local -- --verify — full real-auth Dev app with provider requests blocked
- npm run dev:local — full local app retaining privately configured providers; deliberate operations may use credits
- npm run dev — direct Next.js server without the additional local target/transport guards
- npm run lint — application ESLint
- npm run typecheck — TypeScript
- npm test — original engine/database tests plus mocked provider/cache/live-analytics tests; no live provider calls
- npm run build — production compilation
- npm start — serve the production build
- npm run test:routes — unauthenticated smoke checks against an already running local server (TRADEX_BASE_URL overrides port 3000)
- npm audit --omit=dev — runtime dependency audit

## Market-data architecture

All provider access goes through lib/market-data/provider.ts and its server-only Twelve Data adapter. UI and business logic receive normalized instruments, quotes and chronological OHLC candles; raw provider responses and credentials never enter client props.

| Module           | Responsibility                                                                      |
| ---------------- | ----------------------------------------------------------------------------------- |
| types.ts         | Provider-neutral instruments, quotes, candles and result freshness                  |
| normalizers.ts   | Defensive parsing, symbol validation, asset classification                          |
| transport.ts     | Timeout, authorization header and sanitized HTTP/provider errors                    |
| twelve-data.ts   | Server-only adapter, quote batching, rate guard and disk cache integration          |
| cache.ts         | Central freshness policy, single-flight loading, stale fallback and failure backoff |
| analytics.ts     | Price-derived signal, partial portfolio valuation and price/signal rule evaluation  |
| saved-symbols.ts | Existing persistence eligibility; separate from global discovery                    |

Actual application endpoints:

- /quote: latest quote, OHLC/day movement, currency/exchange and market state when supplied. Latest price comes from this response, avoiding a redundant /price call.
- /time_series: 260 daily candles, ascending order. The client slices these into 1M, 3M, 6M and 1Y ranges without new provider calls.
- /symbol_search: provider-discovered instruments beyond the original fixed list. Accessible through an authenticated local /api/market/search route.

Quote metadata and search supply instrument information when available. Unknown fields are omitted. No paid fundamentals or fictional news/sentiment is displayed. Actual futures contracts are not claimed; the type model supports a future provider adapter. Exchange-reference pages alone are not evidence of available futures-contract data.

### Cache and request policy

| Data                            | Fresh TTL                       | Reason                                                               |
| ------------------------------- | ------------------------------- | -------------------------------------------------------------------- |
| Quotes / supplied market state  | 60 seconds                      | Conservative navigation freshness on a limited development plan      |
| Symbol search / search metadata | 10 minutes                      | Identical discovery queries rarely change                            |
| Daily history                   | 1 hour                          | Reuse across charts and signals; no intraday polling                 |
| Stale real values               | At most 24 hours from retrieval | Keep last successful data through a transient outage, visibly marked |
| Failed requests                 | 60 seconds                      | Avoid repeated requests during quota/outage recovery                 |

Successful normalized public market responses are stored in ignored .cache/tradex-market files and a bounded 500-entry process cache. User data, tokens and API keys are never stored there. A 20ms quote collector batches unique pending symbols; concurrent consumers share promises. Batches still cost one credit per symbol. The process guard limits market usage to seven credits per rolling minute and 750/day, leaving margin under the observed Basic plan (eight/minute). No polling or automatic retry loop runs.

Search waits 450ms after typing, requires two characters, cancels superseded browser requests, handles empty/errors, supports arrow keys/Enter/Escape and closes on outside pointer events. Browser cancellation does not cancel an already-running shared provider request.

**Deployment limitation:** the local disk cache is suitable for this development/staging process. Read-only hosts fall back to memory. Rate counters and in-flight deduplication are process-local; a multi-instance public deployment needs a shared cache/quota coordinator and provider-appropriate licensing. No commercial deployment is included in Phase 1.

## Product routes

- / — public product landing, no fabricated market preview
- /pricing — public Free, Plus, Pro and Elite monthly plan comparison
- /signup — real Supabase email/password account creation with Free membership provisioning
- /login — real cookie-based sign-in
- /dashboard?symbol=... — coherent URL-selected Market Lens, watchlist, portfolio, recent activity and Tradex Insights preview
- /markets — authenticated U.S.-first market discovery hub with broader supported research; Futures is explicitly unavailable
- /insights — authenticated guidance, premium-content states and editorial empty state
- /research — provider-backed discovery
- /research/[ticker] — plan-aware dynamic research with one technical snapshot, Tradex Forecast and keyless ChatGPT/Claude comparison states
- /portfolio — saved holdings and real/cached USD valuation
- /alerts — manual price/signal evaluation, editing, pause/resume and history
- /settings — profile, real membership, AI usage, billing history, upgrade paths and security information
- /admin — server and database authorized live operations shell with Overview, Users, Memberships, Insights, Analytics, AI Providers and Settings

Only label timestamps/market state supplied by the provider. The UI does not advertise all quotes as real-time. Daily bars may include the current session; their dates and observation ranges are visible.

## Signals and calculations

Tradex Signal uses daily closes: five-session momentum (30%), twenty-session momentum (30%), price relative to its twenty-session average (20%), and twenty-vs-sixty-session average trend (20%). Factors are clipped to [-1,1]; weighted scores above 0.18 are bullish and below -0.18 bearish. Strength/agreement and annualized log-return volatility (252-session convention) produce a bounded 0–100 factor score. At least sixty observations are required. There is no sentiment input or probability-of-profit claim.

Saved acquisition costs remain unchanged. Current position value equals quantity times a valid USD quote. Missing or non-USD quotes leave that position unavailable; known market value is explicitly partial and full gain/loss is withheld. No missing quote becomes a zero-priced asset. Position allocation/concentration uses available values; sector/volatility risk estimates are withheld without verified inputs.

Manual alerts use fresh cached quotes and real-price technical signals. Stale/unavailable inputs are skipped. The existing unique (alert_rule_id,dataset_version) constraint is reused with a provider trading-day key, limiting each rule to one record per day. Editing or pause/resume cannot re-arm that day. Existing history remains stored; older demonstration evaluations are shown as archived records, not current market facts. Deleting a rule still cascades its own history.

## Persistence and security boundaries

The existing migration, numeric checks, ownership policies, composite foreign keys and server action authentication remain intact. Phase 1 intentionally preserves the database's 12-symbol persistence constraint for watchlists, USD holdings and alerts: AAPL, NVDA, MSFT, AMZN, TSLA, META, GOOGL, JPM, JNJ, XOM, PG and CAT. Research/search is independent and not restricted to these symbols. Other instruments are research-only; foreign listings cannot be saved as their USD counterparts. Generalizing saved instruments requires a reviewed instrument-identity/currency migration in a later phase.

All ordinary member mutations verify the current Supabase user and restrict ownership through RLS. Trusted external AI quota/provenance RPCs require server-only SUPABASE_SERVICE_ROLE_KEY; no key or user-controlled identity is exposed to the browser. Missing trusted configuration fails closed. Market keys use a server-side Authorization header, never browser query strings, localStorage or public environment variables. Provider failures return sanitized product messages; missing market configuration names TWELVE_DATA_API_KEY only in server development diagnostics.
Admin access uses the current UUID-based user_roles model through tradex_is_admin(). The server layout and narrow administrative RPCs require that role; client navigation receives only an admin visibility boolean. There is no email or user_metadata authorization fallback. Ordinary members cannot elevate their own role/plan, and the admin browser never queries auth.users directly. Live counts and minimum account fields come through guarded RPCs; no invented users or transactions are shown.

Private environment files, browser profiles/storage state, screenshots, logs and build output are ignored. Never include them in a commit.

## Unified release handover

The GitHub-only unified release is prepared on `codex/unified-release-20261126`. See [the release and Docker handover](docs/TRADEX_GITHUB_RELEASE_HANDOVER.md) for packaging, safety boundaries and verification. Manoj and Manish handle hosting; this release does not deploy the application.

## Historical checkpoints and current verification

Verified baseline: e004336c84a223f9eb6670182f5a36cb3f97eb70, pushed before Phase 1.
Phase 1 local checkpoint: bd98627 on feat/premium-live-market-data.
Phase1.5 historical branch: feat/product-shell. Current consolidation branch: feat/ai-comparison-live-admin; newer local work is uncommitted. Do not commit, push or deploy without explicit approval.

The original27 tests and deterministic fixture modules remain as historical baseline coverage. Core provider-backed pages never silently substitute fictional market data. Explicitly labeled fixture research/simulation modes are separate from live market information. Provider unit tests use mock responses, not real credentials or paid API requests. See docs/PHASE1_REPORT.md for actual live/browser results; the earlier IMPLEMENTATION_STATUS.md records the baseline only.

Those early phase reports are historical snapshots, not the current feature inventory. Real role-based admin/editorial/support source and later research/algo/Python modules now exist. Current test counts, live-versus-mocked Auth, configuration availability and remaining limitations are recorded in docs/TRADEX_LOCAL_VERIFICATION.md and docs/TRADEX_REMAINING_FEATURE_GAPS.md. Do not infer present two-account/provider acceptance from a local SQL fixture suite.

## Provider references

[Authentication and error handling](https://twelvedata.com/docs/introduction/quickstart), [request batching](https://support.twelvedata.com/en/articles/5620512-how-to-create-a-request), [credit monitoring](https://support.twelvedata.com/en/articles/5713553-control-over-api-usage), [plan capabilities](https://twelvedata.com/pricing).
