# TradeX route and navigation map

## Current route registry and integration — November 20, 2026

The actual tree contains44 page.tsx files and11 route.ts handlers. The older inventory below describes the earlier checkpoint; this registry and the integration report supersede its missing/proposed entries.

Main workspace navigation now exposes all17 implemented destinations. /research/agents and /research/scanner use real account sessions and /api/research/agents/*, not the preview token login. /strategies/algo embeds the existing simulator. /research/indices and /strategies retain server membership gates and expose saved/fixture controls locally. Account result files are project/UUID scoped. Live account-agent execution remains local-admin-only and separately disabled pending approval.

All normal workspace/admin pages require real Supabase authentication; admin layouts/actions additionally require the UUID role. Same-origin normal APIs return401 without authentication. Dev preview endpoints remain404 in production even with spoofed loopback headers.44 source pages do not mean44 publicly available pages.

| Route | Exact source | Boundary |
|---|---|---|
| `/alerts` | `app/(workspace)/alerts/page.tsx` | Authenticated member; effective plan where required |
| `/calls` | `app/(workspace)/calls/page.tsx` | Authenticated member; effective plan where required |
| `/dashboard` | `app/(workspace)/dashboard/page.tsx` | Authenticated member; effective plan where required |
| `/insights` | `app/(workspace)/insights/page.tsx` | Authenticated member; effective plan where required |
| `/markets` | `app/(workspace)/markets/page.tsx` | Authenticated member; effective plan where required |
| `/movers` | `app/(workspace)/movers/page.tsx` | Authenticated member; effective plan where required |
| `/plans` | `app/(workspace)/plans/page.tsx` | Authenticated member; effective plan where required |
| `/portfolio` | `app/(workspace)/portfolio/page.tsx` | Authenticated member; effective plan where required |
| `/recommendations` | `app/(workspace)/recommendations/page.tsx` | Authenticated member; effective plan where required |
| `/research/[ticker]` | `app/(workspace)/research/[ticker]/page.tsx` | Authenticated member; effective plan where required |
| `/research/agents` | `app/(workspace)/research/agents/page.tsx` | Authenticated member; effective plan where required |
| `/research/indices` | `app/(workspace)/research/indices/page.tsx` | Authenticated member; effective plan where required |
| `/research` | `app/(workspace)/research/page.tsx` | Authenticated member; effective plan where required |
| `/research/scanner` | `app/(workspace)/research/scanner/page.tsx` | Authenticated member; effective plan where required |
| `/settings` | `app/(workspace)/settings/page.tsx` | Authenticated member; effective plan where required |
| `/strategies/algo` | `app/(workspace)/strategies/algo/page.tsx` | Authenticated member; effective plan where required |
| `/strategies` | `app/(workspace)/strategies/page.tsx` | Authenticated member; effective plan where required |
| `/support` | `app/(workspace)/support/page.tsx` | Authenticated member; effective plan where required |
| `/admin/ai` | `app/admin/ai/page.tsx` | UUID-authorized admin |
| `/admin/analytics` | `app/admin/analytics/page.tsx` | UUID-authorized admin |
| `/admin/daily-calls` | `app/admin/daily-calls/page.tsx` | UUID-authorized admin |
| `/admin/gainers-losers` | `app/admin/gainers-losers/page.tsx` | UUID-authorized admin |
| `/admin/insights` | `app/admin/insights/page.tsx` | UUID-authorized admin |
| `/admin/notifications` | `app/admin/notifications/page.tsx` | UUID-authorized admin |
| `/admin` | `app/admin/page.tsx` | UUID-authorized admin |
| `/admin/payments` | `app/admin/payments/page.tsx` | UUID-authorized admin |
| `/admin/recommended-stocks` | `app/admin/recommended-stocks/page.tsx` | UUID-authorized admin |
| `/admin/settings` | `app/admin/settings/page.tsx` | UUID-authorized admin |
| `/admin/subscriptions` | `app/admin/subscriptions/page.tsx` | UUID-authorized admin |
| `/admin/support` | `app/admin/support/page.tsx` | UUID-authorized admin |
| `/admin/users` | `app/admin/users/page.tsx` | UUID-authorized admin |
| `/agent-preview` | `app/agent-preview/page.tsx` | Local development/preview guard |
| `/algo-preview` | `app/algo-preview/page.tsx` | Local development/preview guard |
| `/algo-preview/python` | `app/algo-preview/python/page.tsx` | Local development/preview guard |
| `/api/agent-preview/discover` | `app/api/agent-preview/discover/route.ts` | Local development/preview guard |
| `/api/agent-preview/index` | `app/api/agent-preview/index/route.ts` | Local development/preview guard |
| `/api/agent-preview/live` | `app/api/agent-preview/live/route.ts` | Local development/preview guard |
| `/api/agent-preview/python` | `app/api/agent-preview/python/route.ts` | Local development/preview guard |
| `/api/agent-preview/run` | `app/api/agent-preview/run/route.ts` | Local development/preview guard |
| `/api/index-forecast` | `app/api/index-forecast/route.ts` | Authenticated same-origin API; additional local/plan gates |
| `/api/market/search` | `app/api/market/search/route.ts` | Authenticated same-origin API; additional local/plan gates |
| `/api/python-lab` | `app/api/python-lab/route.ts` | Authenticated same-origin API; additional local/plan gates |
| `/api/research/agents/discover` | `app/api/research/agents/discover/route.ts` | Authenticated same-origin API; additional local/plan gates |
| `/api/research/agents/live` | `app/api/research/agents/live/route.ts` | Authenticated same-origin API; additional local/plan gates |
| `/api/research/agents/run` | `app/api/research/agents/run/route.ts` | Authenticated same-origin API; additional local/plan gates |
| `/demo/admin` | `app/demo/admin/page.tsx` | UUID-authorized admin |
| `/demo/admin/support` | `app/demo/admin/support/page.tsx` | UUID-authorized admin |
| `/demo/member/help` | `app/demo/member/help/page.tsx` | Explicit isolated demo/development only; not normal app |
| `/demo/member` | `app/demo/member/page.tsx` | Explicit isolated demo/development only; not normal app |
| `/demo/member/research` | `app/demo/member/research/page.tsx` | Explicit isolated demo/development only; not normal app |
| `/demo` | `app/demo/page.tsx` | Explicit isolated demo/development only; not normal app |
| `/login` | `app/login/page.tsx` | Public |
| `/` | `app/page.tsx` | Public |
| `/pricing` | `app/pricing/page.tsx` | Public |
| `/signup` | `app/signup/page.tsx` | Public |

### Preserved earlier route inventory


Source inventory recorded November 20, 2026. Initial state was captured before consolidation in `TRADEX_COMPLETE_FEATURE_AUDIT.md`. This map distinguishes actual original routes, newly assigned integration paths and later verification. A page file proves route implementation, not a successful current authenticated Supabase journey. Refer to `TRADEX_LOCAL_VERIFICATION.md` for actual URLs/statuses/screenshots/tests from this task.

Active runtime: repository-root Next.js `app/`; group `(workspace)` does not appear in the URL. Legacy frontend routes and prototype hashes are listed separately and are not main-app aliases. No paid request, remote database write or deployment is implied by this map.

## Shared authorization and data rules

- Public marketing/Auth pages do not use demo authentication. Workspace layout requires the real Supabase user and account/membership; proxy redirects unauthenticated protected pages to `/login?next=...`.
- Admin layout requires `requireLiveAdmin()` and UUID `tradex_is_admin` role. Every mutation rechecks appropriate identity; navigation visibility is not permission enforcement.
- Effective plan: active and unexpired membership, otherwise Free. Free equities; Plus adds ETF/index; Pro adds supported forex/crypto/commodity; unavailable derivatives are not made real by higher plans.
- Saved watchlist/portfolio/alert tickers remain the12 approved USD symbols. This differs from dynamic research discovery.
- Index/Python production execution requires their explicit enable flags plus market-display approval. Original preview/debug routes remain development/loopback-only (or the separate explicit isolated-demo switch for `/demo`).
- Provider-backed pages may fetch real data when deliberately operated with configured credentials; consolidation verification uses saved/fixture transports where needed and never starts new paid research simply to prove navigation.

## Public pages and assets

| Route | Purpose / component and exact source | Role / plan | Data dependency | Discovery / verification boundary |
|---|---|---|---|---|
| `/` | Product landing, MarketingHeader/Footer/BrandTagline; `app/page.tsx` | Public | Static configured copy and plans, no fabricated live preview | Public root/header/footer; preserve real version. |
| `/pricing` | Four-plan comparison; `app/pricing/page.tsx` | Public | `lib/plans.ts` and entitlements | Header/footer; informative, no checkout. |
| `/login` | LoginForm; `app/login/page.tsx`, actions/auth.ts | Public; success goes to allowed next/admin/dashboard | Real Supabase Auth cookies | Header/signup; current live acceptance separate. |
| `/signup` | SignupForm; `app/signup/page.tsx`, actions/auth.ts | Public; starts Free | Supabase signUp/profile/membership triggers | Header/login/pricing selection; email round trip not inferred. |
| `/icon.svg`, `/favicon.ico` | Site icons; `app/icon.svg`, `app/favicon.ico` | Public | Static assets | Browser metadata; not product pages. |
| Unknown paths | Not-found page; `app/not-found.tsx` | Public error | None | Unknown URL should404; middleware redirects alone are not route-existence proof. |

There are no active public `/terms`, `/privacy`, `/contact`, `/forgot-password`, `/reset-password` or custom Auth confirmation/callback routes in the initial inventory. Do not link fake pages or invent legal content.

## Authenticated member workspace

All source paths in this table start at `app/(workspace)/`.

| Route | Purpose / existing component / source suffix | Role / membership | Actual backend/data | Navigation location / initial state |
|---|---|---|---|---|
| `/dashboard` | MarketWorkspace overview; `dashboard/page.tsx` | Auth; asset-category policy must match Research | Account/watchlist/holdings/alerts/editorial plus selected Twelve Data quote/history | Dashboard; initial lacked module hub and selected-symbol gate consistency. |
| `/markets` | Market category/discovery hub; `markets/page.tsx` | Auth; category plan gates | Provider search/quotes, curated symbols | Markets nav. |
| `/research` | Stock and tool discovery; `research/page.tsx` | Auth | Watchlist, InstrumentSearch, research links | Research nav; initially linked Index/Python only. |
| `/research/[ticker]` | Dynamic stock/instrument research and ForecastComparison; `research/[ticker]/page.tsx` | Auth; verified category/effective plan | Twelve Data snapshot, local technicals/Tradex, secured external forecast quota/cache | Search/market/watchlist/symbol links. |
| `/research/indices` | IndexLab; `research/indices/page.tsx` | Auth; integrated ETF/index plan policy | Fixed saved snapshots or explicit provider history; statistical proxy baseline; optional review restricted | Research hub; normal saved controls initially hidden. |
| `/strategies` | PythonLab; `strategies/page.tsx` | Auth; source/type plan policy in integration | Validated fixed Python subprocess; fixture/saved/explicit live OHLCV | Existing Python nav; not a generic arbitrary-code platform. |
| `/strategies/algo` | Reused AlgoTerminal embedded; `strategies/algo/page.tsx` | Auth; synthetic local simulation | Client deterministic fixtures, virtual cash/orders, Lightweight Charts | New consolidation entry; retain existing `/algo-preview`. Source wrapper exists; browser proof in final report. |
| `/calls` | DailyCallCard; `calls/page.tsx` | Any authenticated member reads published; admin handles drafts | Real daily_calls, published filter/RLS | Daily Calls nav; current published Calls are not premium-tiered individually. |
| `/insights` | Published insight content; `insights/page.tsx` | Auth; premium requires active unexpired Plus+ | editorial_entries kind=insight, RLS; explicit optional sample layout | Market Insights nav. |
| `/recommendations` | Published recommendations; `recommendations/page.tsx` | Auth; premium row RLS | Same editorial repository kind=recommendation | Recommended Stocks nav. |
| `/movers` | Editorial highlights and selected quote moves; `movers/page.tsx` | Auth; actual market data restrictions | Editorial kind=mover plus bounded selected quotes | Top Movers nav; not exchange-wide scanner. |
| `/portfolio` | PortfolioManager; `portfolio/page.tsx` | Own authenticated holdings | Supabase holdings/actions and quote-backed USD valuation | Portfolio nav/dashboard; manual holdings, no broker account. |
| `/alerts` | AlertsManager; `alerts/page.tsx` | Own auth;5/20/100/250 plan limits | Rules/history, serialized trigger, manual live-price/signal evaluation | Alerts nav; no delivery scheduler. |
| `/support` | SupportWorkspace member; `support/page.tsx` | Owner-only tickets/conversations | support_tickets/messages via narrow RPCs/RLS | Help & Support nav; selected ticket/status query controls. |
| `/plans` | Plan comparison/account history; `plans/page.tsx` | Auth; real membership | memberships and membership_transactions readers | Plans & Membership/account menu; no purchase/activation. |
| `/settings` | Profile/plan/usage/billing/security information; `settings/page.tsx` | Own authenticated account | Profile save, real effective membership/usage/history, signout | Settings/account menu; `/settings#billing` anchor included in integration fix. |

### Assigned new research workspace paths

These paths are the minimal consolidation scope, not evidence of a new paid research backend. The final route-source appendix and verification report establish what was actually created.

| Path | Reuse / expected backend | Role / plan / data restrictions | Entry and return flow |
|---|---|---|---|
| `/research/agents` | Existing ResearchModes/AgentLab/LiveLab/summary/evidence UI; new account-scoped safe API adapter | Supabase identity, no client-selected owner; fixture and explicitly shared saved historical reports by default; paid dispatch remains gated | Research group/hub and dashboard; return to stock Research or tools without leaving shared Shell. |
| `/research/scanner` | Same discovery engine and UI with discovery selection | Bounded configured universe, real saved report or explicit fixture; no exchange-wide/live claim | Research group/hub; comparison and expanded evidence reuse. |
| `/admin/research` | Account/operation monitoring entry assigned to parent | Existing admin UUID gate, no keys or unapproved provider activation | Admin research group; detail/actual implementation source must be checked in final appendix. |

## Administrator workspace

Every route is protected by `app/admin/layout.tsx` -> `lib/admin-live.ts` -> UUID role predicate. All are in `components/admin-shell.tsx`; root admin has a Back to workspace link. Plan possession alone never grants admin. Calls/editorial/support server actions independently enforce admin.

| Route | Source page / shared component | Backend/function / actual purpose | Data restrictions / limitations |
|---|---|---|---|
| `/admin` | `app/admin/page.tsx`, AdminMetric | admin_overview: real account/usage/membership/recognized-success counts | Not demo customer metrics. |
| `/admin/users` | users/page, AdminTable, membership form | admin_users + admin_set_membership | Plan change only; not arbitrary account/role administration. |
| `/admin/subscriptions` | subscriptions/page | admin_memberships/admin_overview/admin_membership_transactions | Actual records and statuses; payment execution absent. |
| `/admin/payments` | payments/page re-exports subscriptions | Same history/operations page | Alias, not checkout or real payment gateway. |
| `/admin/daily-calls` | daily-calls/page; editor/card/action forms | Real daily_calls create/edit/publication/status/delete | Drafts private; manual status, no invented performance. |
| `/admin/insights` | insights/page; AdminEditorial insight | editorial_entries/actions | Admin CRUD/publish/premium/rank. |
| `/admin/recommended-stocks` | recommended-stocks/page; same editor | editorial_entries kind=recommendation | Rationale/outlook/risk, no extra fake recommendation workflow. |
| `/admin/gainers-losers` | gainers-losers/page; same editor | editorial_entries kind=mover | Editorial highlights, not a live market-wide rankings engine. |
| `/admin/support` | support/page; SupportWorkspace admin | Actual queue/ticket/messages/reply/priority/status RPCs | Owner/admin RLS, queue filters; no email delivery implied. |
| `/admin/notifications` | notifications/page | tradex_login_notification_history and current policy | Viewing sends nothing. Empty/off honest; provider accepted differs from delivered. |
| `/admin/analytics` | analytics/page; metrics/tables | admin_analytics/overview/users | Real adoption counts; no independent analytics warehouse. |
| `/admin/ai` | ai/page | admin_ai_status + private key-presence/model metadata | Configured label is not provider connectivity proof; no secrets displayed. |
| `/admin/settings` | settings/page | Static read-only platform presentation | No mutation controls or automatic security health test. |

## Existing preview routes — preserve isolated behavior

| Route | Exact source / purpose | Gate / membership | Persistence / navigation |
|---|---|---|---|
| `/agent-preview` | `app/agent-preview/page.tsx`; ResearchModes local lab | Development + loopback/forwarded-host; real provider operations additionally lab authorization | Fixture/saved/live workbench; token-owned original lab checkpoints; not private account history. |
| `/algo-preview` | algo-preview/page; AlgoTerminal | Strict development+loopback | Synthetic client simulator; original preview kept while account wrapper reuses it. |
| `/algo-preview/python` | algo-preview/python/page; PythonLab preview | Development+loopback; saved/live additionally lab session | Real bounded Python compute with labeled source. |
| `/demo` | demo/page; DemoPreview | Loopback development or explicit separate isolated-demo deployment | Browser/origin-only simulated state, mode/section query, no real user/plan change. |
| `/demo/member` | demo/member/page | Same demo gate | Redirects to member overview query. |
| `/demo/admin` | demo/admin/page | Same demo gate | Redirects to admin overview query; preview role is not real admin authorization. |
| `/demo/member/help` | demo/member/help/page | Same demo gate | Redirects to member support section. |
| `/demo/member/research` | demo/member/research/page | Same demo gate | Redirects to member research section. |
| `/demo/admin/support` | demo/admin/support/page | Same demo gate | Redirects to admin support section. |

Demo query sections: overview, calls, insights, recommendations, movers, support, research, plans, users, payments, notifications. Member mode rejects admin-only users/payments/notifications sections. Simulated Free/Plus toggles never change Supabase subscriptions. Normal Production must not expose development preview routes; do not weaken this to make new user routes work.

## Existing API inventory

API routes are not sidebar destinations. UI components call them explicitly; no arbitrary input is evaluated as code or filesystem paths. Main-app APIs use real account authorization and same-origin checks, while original preview APIs retain separate local lab contracts.

| Method / route | Exact source | Caller/gate / plan | Real function and dependencies / initial state |
|---|---|---|---|
| GET `/api/market/search` | app/api/market/search/route.ts | Supabase authenticated; server provider key | Twelve Data symbol_search and cache; isolated deployment gracefully refuses. No mock fallback. |
| POST `/api/index-forecast` | app/api/index-forecast/route.ts | Supabase + exact-origin/private headers; production index+display flags; integrated index plan gate | parseIndexInput/buildIndexForecast; saved/live ETF proxy quantitative baseline; main route rejects paid review unless separately authorized. |
| POST `/api/python-lab` | app/api/python-lab/route.ts | Supabase + exact origin; production Python+display flags; integrated source/type policy | parsePythonInput/executeBacktest; fixed approved Python strategies/JSON and bounded subprocess; fixture/saved/live source explicit. |
| POST `/api/agent-preview/run` | app/api/agent-preview/run/route.ts | Development-loopback/origin/body guard; one run | scan/analyze fixture mock reasoning only, NDJSON or JSON; no paid provider. |
| POST `/api/agent-preview/live` | app/api/agent-preview/live/route.ts | Local gate + enabled live policy + lab bearer/session; explicit unlock | Genuine stock study, status/resume/cancel/saved/report actions; original lab-owned checkpoints and metered providers. |
| POST `/api/agent-preview/discover` | app/api/agent-preview/discover/route.ts | Same local/live lab identity | Curated bounded universe, shortlist/study/comparison with common cutoff and recovery. |
| POST `/api/agent-preview/index` | app/api/agent-preview/index/route.ts | Local lab identity; optional review needs live permissions/budget | Index baseline/review local workbench; not automatically active in account UI. |
| POST `/api/agent-preview/python` | app/api/agent-preview/python/route.ts | Local gate; saved/live require lab identity | Same bounded Python computation; never swap main account UI to preview Auth just to access saved mode. |

New account research API names/action contracts will be recorded in the final generated source appendix after parent integration. They must use server-derived UUID, private/no-store responses, bounded bodies, same-origin checks, account-scoped jobs and safe saved/fixture selection. A missing/new route is not filled with a placeholder handler in this documentation.

## Server Actions, metadata and non-routes

`app/actions/auth.ts`, workspace.ts, admin.ts, daily-calls.ts, editorial.ts and support.ts are Next Server Actions invoked by real forms, not REST paths or public callable bypasses. They check auth/role and/or call guarded RPCs and revalidate existing pages. No payment webhook, broker/order endpoint, social publishing API, public intake API or password recovery endpoint exists in the initial inventory.

`app/layout.tsx`, workspace/admin/demo layouts, loading/error/not-found components and `_next` assets are implementation infrastructure, not additional features. A metadata icon is not a dashboard page.

## Historical routes preserved as references, not active product routes

- `frontend/app`: `/`, `/auth`, `/dashboard`, `/symbol/[ticker]`, `/portfolio`, `/alerts`, `/orders`, `/positions` under a DIFFERENT Next15 runtime. Its API/mock fallbacks are not used by the active root app.
- `backend/app/main.py` and fastapi_app.py expose historical account/order/positions/market/sentiment/risk/compliance APIs over an in-memory mock store. They are not the root application's data backend or official IBKR integration.
- `prototype/` has static/hash-navigation design screens and six export HTML files. No server or Supabase session.
- Do not create duplicate root `/orders` or `/positions` pages by copying historical demo assumptions. Existing `/strategies/algo` is explicitly virtual historical simulation.

## Unified user flow and acceptance

Home → Login/Signup → Dashboard hub → Research (Stocks / AI Research Agents / Opportunity Scanner / Index Forecast) or Trading & Strategies (Algo Simulator / Python Lab) → Portfolio/Alerts → Editorial (Calls / Insights / Recommendations / Movers) → Support → Account/Plans. UUID admins also enter Admin Console and return to Dashboard.

This is the intended consolidation map, not a claim of completed live acceptance. Parent records actual route statuses, role/plan denial, no-cost saved/fixture actions, production preview isolation and screenshots. Initial source counts and final added paths must remain distinguishable.


## Initial/final source registry checkpoint

This registry is mechanically derived from existing app page/route files at the documentation-draft checkpoint. It is source inventory only; later route additions are appended after implementation. It is not an HTTP or authenticated acceptance report.

| Route | Type | Exact source |
|---|---|---|
| `/` | Page | `app/page.tsx` |
| `/admin` | Page | `app/admin/page.tsx` |
| `/admin/ai` | Page | `app/admin/ai/page.tsx` |
| `/admin/analytics` | Page | `app/admin/analytics/page.tsx` |
| `/admin/daily-calls` | Page | `app/admin/daily-calls/page.tsx` |
| `/admin/gainers-losers` | Page | `app/admin/gainers-losers/page.tsx` |
| `/admin/insights` | Page | `app/admin/insights/page.tsx` |
| `/admin/notifications` | Page | `app/admin/notifications/page.tsx` |
| `/admin/payments` | Page | `app/admin/payments/page.tsx` |
| `/admin/recommended-stocks` | Page | `app/admin/recommended-stocks/page.tsx` |
| `/admin/settings` | Page | `app/admin/settings/page.tsx` |
| `/admin/subscriptions` | Page | `app/admin/subscriptions/page.tsx` |
| `/admin/support` | Page | `app/admin/support/page.tsx` |
| `/admin/users` | Page | `app/admin/users/page.tsx` |
| `/agent-preview` | Page | `app/agent-preview/page.tsx` |
| `/alerts` | Page | `app/(workspace)/alerts/page.tsx` |
| `/algo-preview` | Page | `app/algo-preview/page.tsx` |
| `/algo-preview/python` | Page | `app/algo-preview/python/page.tsx` |
| `/api/agent-preview/discover` | API | `app/api/agent-preview/discover/route.ts` |
| `/api/agent-preview/index` | API | `app/api/agent-preview/index/route.ts` |
| `/api/agent-preview/live` | API | `app/api/agent-preview/live/route.ts` |
| `/api/agent-preview/python` | API | `app/api/agent-preview/python/route.ts` |
| `/api/agent-preview/run` | API | `app/api/agent-preview/run/route.ts` |
| `/api/index-forecast` | API | `app/api/index-forecast/route.ts` |
| `/api/market/search` | API | `app/api/market/search/route.ts` |
| `/api/python-lab` | API | `app/api/python-lab/route.ts` |
| `/api/research/agents/run` | API | `app/api/research/agents/run/route.ts` |
| `/calls` | Page | `app/(workspace)/calls/page.tsx` |
| `/dashboard` | Page | `app/(workspace)/dashboard/page.tsx` |
| `/demo` | Page | `app/demo/page.tsx` |
| `/demo/admin` | Page | `app/demo/admin/page.tsx` |
| `/demo/admin/support` | Page | `app/demo/admin/support/page.tsx` |
| `/demo/member` | Page | `app/demo/member/page.tsx` |
| `/demo/member/help` | Page | `app/demo/member/help/page.tsx` |
| `/demo/member/research` | Page | `app/demo/member/research/page.tsx` |
| `/insights` | Page | `app/(workspace)/insights/page.tsx` |
| `/login` | Page | `app/login/page.tsx` |
| `/markets` | Page | `app/(workspace)/markets/page.tsx` |
| `/movers` | Page | `app/(workspace)/movers/page.tsx` |
| `/plans` | Page | `app/(workspace)/plans/page.tsx` |
| `/portfolio` | Page | `app/(workspace)/portfolio/page.tsx` |
| `/pricing` | Page | `app/pricing/page.tsx` |
| `/recommendations` | Page | `app/(workspace)/recommendations/page.tsx` |
| `/research` | Page | `app/(workspace)/research/page.tsx` |
| `/research/[ticker]` | Page | `app/(workspace)/research/[ticker]/page.tsx` |
| `/research/indices` | Page | `app/(workspace)/research/indices/page.tsx` |
| `/settings` | Page | `app/(workspace)/settings/page.tsx` |
| `/signup` | Page | `app/signup/page.tsx` |
| `/strategies` | Page | `app/(workspace)/strategies/page.tsx` |
| `/strategies/algo` | Page | `app/(workspace)/strategies/algo/page.tsx` |
| `/support` | Page | `app/(workspace)/support/page.tsx` |

Current checkpoint: 42 page route files and 9 API handlers. Generated icons/Next internal assets are additional infrastructure, not pages.
