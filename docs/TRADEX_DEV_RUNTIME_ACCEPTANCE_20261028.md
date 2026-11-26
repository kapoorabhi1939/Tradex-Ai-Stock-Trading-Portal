# TradeX Dev — real application runtime acceptance

October 28, 2026 (Asia/Calcutta). **Overall: PARTIAL / NOT PRODUCTION-READY — STOPPED for HIGH-severity AI budget admission exposure.**

Authorized project: **xukxyovhsfwpqpzlhsml** only. This run used the actual local Next.js application and real Dev Supabase Auth/PostgREST/RPCs, not the isolated demo adapter. Production and the original Vercel site were not accessed or changed.

## Verified security stop

A dedicated Free account with monthly allowance **2** and usage **0** concurrently called the actual authenticated generation-claim RPC for three distinct supported symbols. **3/3 were accepted**, while quota usage/reservation remained **0**. The implementation reads usage before the provider call, acquires only a per-user/symbol/provider deduplication claim, then calls the provider before recording consumption. There is no atomic user/month budget reservation across concurrent symbols/providers.

**Severity: HIGH (paid-provider admission / resource-budget risk).** This establishes the unsafe admission boundary together with application call-order inspection. It does **not** claim an observed paid billing overrun: no paid provider call was made, and actual over-billing was deliberately not tested. The gap is specifically lack of pre-call reservation, not evidence that the claim RPC was designed to be a quota-reservation API.

Relevant current source:

- lib/forecasts/user-experience.ts:170 — request-local allowance check.
- lib/forecasts/user-experience.ts:176 — per-symbol generation claim.
- lib/forecasts/user-experience.ts:190 — provider called before storage/accounting.
- lib/forecasts/user-experience.ts:221 — remaining allowance read/calculated per request.
- supabase/migrations/202609160001_tradex_v2.sql:167 — claim RPC does not reserve a monthly budget.
- supabase/migrations/202609160001_tradex_v2.sql:196 — recording/accounting occurs after generation; its usage check is also non-serialized.

Testing halted immediately after this finding. The owned QA Next.js process tree was stopped. No further runtime probes, records, cleanup or database/security changes were performed afterward. Remaining investigation was limited to local evidence/source/documentation and a scan of existing client artifacts.

## Feature-by-feature results

PASS means only the stated exercised scope passed; it is not a claim that all edge cases or omitted CRUD operations passed.

| Feature | Status | Actually tested / limits |
|---|---|---|
| Environment / real application | PASS | Independent Dev identity and all five history entries verified. Stale .next archived; fresh real Next.js server, no isolated demo or mock auth; Dev-only network guard. Local required Supabase/Twelve Data/OpenAI keys present; Claude absent. |
| Test account provisioning and Auth triggers | PASS | Exactly two dedicated ordinary .test users and one dedicated .test admin were provisioned via real Dev Auth Admin API with email confirmation and no delivery. Real password grants and server-issued JWT issuer/user checks passed. Profiles, Free memberships and ordinary-role creation passed; only the dedicated admin UUID was promoted in user_roles. |
| Public signup / verification email | PARTIAL | Real signup page and required-field validation exercised. Full public signUp/verification-email flow deliberately not exercised after user selected admin-confirmed .test accounts without email delivery. Admin provisioning is not presented as end-to-end public signup. |
| Login / refresh / logout / re-login | PASS | Actual Next.js login forms used for all three accounts. Members redirected to /dashboard; admin to /admin. Browser refresh retained sessions. Wrong password rejected. Logout redirected protected pages to login; sign back in retained holdings and support conversation. |
| Dashboard / navigation | PARTIAL | Protected Dashboard and workspace routes returned HTTP 200 using real Dev sessions. Navigation and missing-market-data rendering worked. Live quote/chart panels were not accepted as tested because provider networking was intentionally blocked. |
| Profile / settings | PASS | Display name changed through real UI, verified through an authenticated Dev read and after refresh. Current Free/Plus membership and empty billing-history view loaded. |
| Watchlist | PARTIAL | Authenticated Dev add/re-add, browser refresh persistence and actual UI removal passed. Add-from-Research was not exercised because no current quote was loaded. |
| Portfolio holdings | PARTIAL | UI creation and two consecutive edits persisted against authenticated Dev reads; final four shares at USD 100 acquisition cost displayed USD 400 cost basis after refresh. Live-price valuation/gain-loss and deletion were not tested. |
| Research / charts / Tradex / external AI | PARTIAL | Actual protected /research/AAPL route returned 200 and handled unavailable market data. No fresh provider quote/candles, Tradex numerical forecast/chart, external forecast, caching of a new model result or model comparison was accepted as runtime-verified. All provider egress was blocked; no fake prices/forecasts substituted. |
| Alerts / sequential Free limit | PARTIAL | UI creation and refresh persisted. Five dedicated Free test rules were retained, and the real UI rejected the sixth. Price-backed evaluation, triggered history, edit/delete and race testing were not completed. |
| Admin Dashboard / routes / live metrics | PASS | Dedicated UUID admin logged in to /admin and loaded Users, Subscriptions, AI, Analytics, Notifications and Payments routes. Live overview returned exactly three test users, two Free / one Plus, zero successful transactions and zero recognized revenue. Provider status reflected intentionally disabled QA process credentials. |
| Membership administration / active plans | PASS | Admin changed dedicated member B to Plus through the actual admin UI. Authenticated member read and refreshed Settings showed Plus. No payment/transaction record was fabricated. |
| Daily Calls | PASS | Admin UI created a clearly labeled synthetic draft; it was hidden from a member. UI publication made it visible after refresh. Direct authenticated draft-visibility and ordinary-member insertion-denial checks passed. Edit/status/unpublish/delete were not exercised. |
| Insights publishing / paid visibility | PASS | Admin UI saved public and premium insights to Dev. Free member saw public content and could not see premium content; active Plus member saw the premium insight. Direct REST enforcement independently passed. Extra private editorial draft was hidden from a normal member. |
| Recommendations | PASS | Admin UI published explicitly labeled QA recommendation; member page loaded it from Dev. It was not represented as a real investment recommendation. |
| Top Movers | PARTIAL | Admin editorial publication and member display passed. Live provider percentages, gainers/losers sorting and exchange-wide coverage were not tested or claimed. |
| Support tickets | PASS | Member created a ticket through UI; admin replied and set High/resolved through UI. Member refresh showed the reply/status; another member and anonymous client could not read ticket/messages. Cross-user replies, reopening, edit/delete and comprehensive queue filtering were not exercised. |
| Upgrade prompts / plan links | PASS | Free Explore Plus modal displayed, dismissed and frequency-limited repeat prompting. Active Plus member had no Free-modal trigger. Informational plan pages loaded; payment processing was not invoked. |
| Private-record RLS / anonymous denial | PASS | Actual signed Dev sessions verified owner records exist, then member B and anonymous requests returned no member-A data for profiles, memberships, watchlists/items, holdings, alerts and support tickets/messages. Cross-user holding update was denied and the saved quantity was unchanged. Other empty-table/direction combinations were not exhaustively tested. |
| Admin / plan self-elevation | PASS | Authenticated ordinary-user role/plan table updates were denied; admin predicate stayed false and plan stayed Free. admin_users, admin_overview, admin_set_membership and admin-only support settings RPCs rejected the normal user (42501). Normal member Calls/editorial creation was rejected. |
| AI monthly-budget concurrency | FAIL | HIGH: Free allowance 2, initial usage 0; three simultaneous distinct-symbol generation claims were accepted while usage/reservation remained 0. Actual provider calls and a paid billing overrun were not attempted. Source confirms the application reads usage before claiming/calling the provider and only records usage afterward. Runtime testing stopped at this finding. |
| Forecast cache provenance / TTL | PARTIAL | Source review shows authenticated EXECUTE on record_ai_forecast with caller-controlled payload/source/TTL and an existing-entry update path. No live cache-forgery write or fabricated AI result was attempted before the security stop. |
| Expiry / canceled / past-due consistency | PARTIAL | Active Free/Plus and paid-content policies were tested. Expired/inactive runtime fixtures were not run before the stop. Source review shows UI entitlement/allowance derived from raw plan, while editorial RLS requires active/unexpired membership. |
| Alert-limit concurrency | PARTIAL | Sequential Free cap passed. Concurrent race was not executed after the serious-security stop; source trigger counts current rows without per-user serialization. |
| Secrets / paid actions / hosted boundaries | PASS | 96 generated client JS/map/JSON artifacts scanned for configured private provider credentials and generated QA passwords/access/refresh tokens: zero exact matches. Credentials remain in ignored local credential/session storage, not source or reports. No paid model/provider request, real payment, TradeX email/WhatsApp delivery, real trading order, Production DB access, Vercel/VPS change, commit, push or deployment was performed. |

## Evidence and harness corrections

Browser evidence contains **41 PASS checks**, 3 explicit PARTIAL checks and one corrected harness timing observation. Security evidence contains **21 PASS checks and one FAIL**. These are scoped acceptance observations, not a rerun of the complete application regression suite.

Harness-only corrections: Windows ESM preload/import paths; official CLI keys response parsing; CLI credential-loading sandbox fallback to the already installed Playwright runtime; waiting for streamed UI completion. A premature portfolio USD 400 assertion was independently checked against the saved holding and settled UI, then retested successfully. No product defect was fixed or hidden, and no application/security migration was rewritten.

Actual Dev Auth triggered profile, Free membership and ordinary user-role creation for all three test accounts. Only the test administrator UUID received the admin application role. This is real Auth-trigger evidence; public email-confirmation signup remains separately unverified by explicit user choice. Browser sessions were separate; credentials were privately read at execution time and never embedded in code/CLI arguments. The earlier simulated QA service was not started.

Initial protected-route loads took approximately 2–4 seconds in development; first AAPL Research compilation was approximately 18 seconds. These are development observations, not Production performance measurements. Mobile/responsive, full browser-console/network acceptance, full regression, production build and npm audit were not rerun during this runtime task, and no pass is claimed for them.

## Retained isolated fixtures / cleanup boundary

The three dedicated .test accounts and their data are retained; no pre-existing records were deleted and no destructive cleanup ran. Known successful operations left one admin / two ordinary roles; two Free / one Plus memberships; one updated profile; one watchlist/item; one holding (4 shares, USD 100 acquisition cost); five Free alert rules; one support ticket/two messages; published and private draft QA content; a membership audit entry; and three two-minute generation-claim records. The claims expire logically after two minutes; no claim-row deletion is claimed. Published content is clearly labeled DEV QA/synthetic, not real historical advice or performance.

These fixture counts are derived from successful recorded test operations; no final database inventory was queried after the security stop. All five migration files/history were verified before account creation. Runtime data now intentionally violates old empty-database verifier assumptions; that is not a reason to rerun migrations or reset the database.

Ignored private evidence: .tools/runtime-dev-20261028/ contains redacted browser snapshots, browser/security result JSON, quota-admission evidence, generated credentials/session state and fixture harnesses. Do not commit or deploy this directory. No credential values or account login identities appear in this report.

## Required next actions

See **TRADEX_PRODUCTION_READINESS_PLAN.md**. No new migration, ACL repair or security fix was applied. No runtime testing should resume until the serious admission issue has been reviewed and an explicit scoped fix/retest authorization is given. Hosted release remains out of scope.
