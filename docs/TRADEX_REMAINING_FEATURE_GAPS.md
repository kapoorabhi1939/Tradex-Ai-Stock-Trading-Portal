# TradeX remaining feature gaps and approval boundaries

## Current post-integration status — November 20, 2026

This section supersedes pending/proposed runtime statements in the preserved initial inventory below. Current acceptance evidence is in [TRADEX_LOCAL_VERIFICATION.md](TRADEX_LOCAL_VERIFICATION.md), with changes and limits in [TRADEX_UNIFIED_INTEGRATION_REPORT.md](TRADEX_UNIFIED_INTEGRATION_REPORT.md).

| Area | Current classification | Current evidence / remaining boundary |
|---|---|---|
| Original real application | Fully working and integrated for tested flows | Root Next.js; real Dev Supabase login/logout/refresh, dashboard and settings/account reads; no mock-auth replacement. |
| Dev database | Working | ACTIVE_HEALTHY, PostgreSQL17.11; six migrations recorded;12/12 security checks pass. No schema changes this session. |
| Workspace navigation | Fully integrated | Seventeen links grouped into markets/portfolio, research, strategy simulation, published research and account. Dashboard hub and Research links. |
| Dashboard entitlement repair | Fixed and tested | Shared metadata-first/effective-plan gate; six focused tests plus research endpoint Free/Plus checks. Query strings cannot authorize paid categories. |
| Five agents/Scanner | Working, restricted | Account-authenticated synthetic workflow and shared historical research review work; latest fixture restores after refresh and is isolated between users. No fresh live provider run. |
| Summary/Expanded Research | Working with saved real research | Existing JPM/JNJ shared historical archive; summaries, comparison, evidence, traces and backtest descriptions reused. Dated sample, not newly generated account history. |
| Checkpoint/resume | Partially integrated | Namespaced account store and existing pipeline preserved. Live start/resume requires separate local admin approval; metered runtime was not exercised. |
| Research history | Partial | Latest result/checkpoint stored per project/account on this local machine. No full durable Supabase research-job/history service. |
| Algorithmic trading | Working simulation | Authenticated terminal, SMA/EMA, next-open simulated fills, fees/slippage, account/equity and comparisons. No broker/orders. |
| Python Lab | Working, plan restricted | Real Python subprocess; SMA/EMA/RSI tests, parity, resource limits. Browser synthetic backtest passed; ETF data requires active Plus+. |
| Index forecast | Working with saved ETF data | Paid-member SPY proxy forecast available; Free backend denied. No claim that direct SPX/NDX/DJI is licensed/available. |
| Support | Working and integrated | New approved Dev ticket/member+admin replies/priority/resolution; other-member DB/page denial. |
| Daily Calls | Working and integrated | New draft/publish/status/unpublish against actual Dev; all signed-in members may read published calls. No invented premium-call tier. |
| Insights/recommendations | Working, plan restricted | Real editor/publication and premium Free denial/Plus visibility, including RLS. |
| Movers | Partial | Existing selected-universe quote ranking/editorial context; not an exchange-wide scanner. Fresh provider ranking not repeated. |
| Watchlist/portfolio/alerts | Working within current limits | New approved records persisted. Portfolio two edits matched DB. Free alert limit rejected sixth; no new live evaluation. Saved symbols remain a fixed12. |
| External stock forecasts | Requires local configuration/approved usage | Adapters and independent Tradex math preserved. Trusted service credential absent; no paid requests; generation fails closed. |
| Public signup | Implemented, email flow unverified | No new accounts created this session. Password recovery/legal/contact still missing. |
| Admin | Working and integrated | UUID role gating; real Dev users/membership counts and zero recognized revenue. Notification/payment administration remains inactive. |
| Public/VPS release | Not ready | Local job storage/live admission integration, moderate Next.js audit finding, provider/service configuration and deployment/security approval remain. |
| Payments/notifications/social/broker automation | Missing or intentionally inactive | No payment checkout, no live email/WhatsApp, no broker orders/social publishing activated. |

Final executed counts:224 app tests,26 native PostgreSQL security groups,8 Dev-tooling tests,18 Python tests,35 built route checks+30 isolation checks; lint/typecheck/webpack build pass. Responsive27/27 across390/768/1440. npm audit:one moderate Next package,0 high/critical. No commit/push/deploy.

### Preserved initial inventory follows


Recorded November 20, 2026. This file separates source gaps from current runtime proof. Initial inventory precedes the local integration; final accepted changes and test results are in `TRADEX_UNIFIED_INTEGRATION_REPORT.md` and `TRADEX_LOCAL_VERIFICATION.md`. A planned correction is not a pass. No deployment, database migration, external activation or paid run is authorized by this document.

## P0 — Required for an honest, functional unified localhost application

| Gap | Evidence / actual impact | Smallest permitted local action | Dependency / completion proof |
|---|---|---|---|
| Implemented research and algo tools initially disconnected from account shell | Agent/algo previews have their own Auth/gates/navigation; index/Python already protected but hide saved controls | Reuse components in `/research/agents`, `/research/scanner`, `/strategies/algo`; keep index/Python paths and grouped hub links | Anonymous denial, back navigation, deliberate saved/fixture operation, no paid/API side effects merely loading a page;390/768/1440 browser check. |
| Global lab checkpoint/owner cannot become private user history | localResearch derives owner from shared lab token; latest-discovery is shared file | Account-derived principal and safe namespaced jobs for new local fixture runs; curated existing result explicitly shared historical saved example | Cross-user read/status/retry/cancel denial, fixed allowlisted paths, no arbitrary owner/path, completed-stage reuse and no duplicate paid dispatch. |
| Dashboard Market Lens initially bypasses paid asset-class gate | URL-selected symbol fetch lacks Research page's membership/type policy | Apply existing common server asset classification before fetching protected category | Free equity allowed; ETF/index denied for Free; unknown type fails closed; matching Research behavior. Core agent implementing; final proof pending. |
| Current live authentication/persistence is not established by old reports | Retained Dev account files/sessions are old; real login is not read-only because it may refresh session/profile | Verify approved Dev target read-only, then use permitted existing session if available; otherwise explicitly isolated local test harness | Distinguish genuine Supabase Auth from mock Auth in all reports. Never disable requireUser/admin/RLS to demonstrate pages. No new remote accounts or roles without scope. |
| Older local app test harness omits AI hardening M6 | tests/local-database.ts initially applies only migrations1–5 | Use compatible six-migration isolated harness or clearly state partial coverage; retain native concurrency suite | Actual tested schema version list, no unsafe legacy RPC exposure, authenticated/anonymous/cross-user security tests. |
| Paid stock forecast may require missing trusted service configuration | security-store.ts requires server-only SUPABASE_SERVICE_ROLE_KEY and six-migration RPC contract | Keep external generation fail closed; list configuration need privately, no key printed or silently reused | Current key-presence check is not provider acceptance. No fresh paid model test without separate approval. Independent Tradex still works. |
| Production preview/debug isolation must survive integration | `/demo`, `/agent-preview`, `/algo-preview`, preview APIs use loopback/development guards | Add main-app wrappers, preserve original route guards rather than broadening them | Production-build unauthenticated preview routes404; wrong origin/host forwarded-host denied; private API responses. |
| Research costs must not be accidentally activated during demonstration | Lab filesystem budgets are not general membership quota; newly connected UI could call paid endpoints | Safe explicit saved/fixture default; real-dispatch gates remain closed unless separately approved | Mock/record transport assertions, no model calls on navigation, unchanged configured budget ceilings. |
| Existing UI copies/anchors not fully coherent | Elite selection missing; Plans links billing anchor absent | Small copy/anchor fixes only | Actual selected Elite information and link destination test; no fake checkout. |
| Broad modified/untracked tree must be preserved and reviewed | Current advanced implementations not committed; older roots remain present | Inspect/batch changes and document exact source; no reset/clean/stash/discard | git diff --check, intended file inventory, secret/artifact exclusion, zero unauthorized Git/deploy operations. |

## P1 — Important launch/security/operational work after local consolidation

| Item | Current source state | Next action / approval boundary | Verification |
|---|---|---|---|
| Real hardened Dev runtime acceptance | Source and historical schema/native tests exist; current runtime must be recorded freshly | Separate controlled runtime writes/paid budget as needed, reuse Dev fixtures without destructive cleanup | Free2/3 simultaneous requests, shared-provider burst, duplicates/failure/expiry/refunds; cache provenance/TTL; user-v-admin/anonymous/cross-user RLS; concurrent alerts. |
| Admin plan change with stale expiry | Existing admin_set_membership changes plan/status but can retain old current_period_end; effective access may remain Free | Prepare reviewed additive SQL only; no unapproved remote fix | Reproduce isolated, decide intended activation period/business rule, approved Dev migration + verification before hosted use. |
| Recovery/verification and public legal/contact | Login/signup exist; delivery not accepted, no password recovery or legal/contact pages | Implement scoped recovery and verified redirect/resend flow; obtain legitimate legal/contact text | Controlled inbox end-to-end, expired/reused reset token, password/session rules; actual legal links. No invented policy. |
| Commercial subscriptions/payments | Prices/entitlements/history exist; no PayPal/Stripe checkout, capture, webhook or automatic activation | Merchant/provider selection, sandbox credentials and business rules; mock/sandbox first, explicit activation later | Signature/amount/currency/plan/idempotency tests, refund/renew/cancel handling, verified transactions/history/reconciliation. No fake records or real charges. |
| Paid-agent research release contract | Account saved/fixture integration can work locally; original metering is workstation experiment slots | Reviewed multi-user per-account jobs/quotas/durable persistence/cancel/resume and market cost control | Concurrent users, authorization, duplicate dispatch, failures/restarts, budget accounting and retention. Do not misuse fixed stock-forecast RPC schema for agent reports. |
| Cache and upstream credit coordination | Core provider caches/counters are process-local; agent filesystem slots are bounded local cost controls | Define shared cache/provider budget for intended multi-worker server model; preserve data licensing | Multi-process/restart load tests and provider credit cap; no paid overage during tests. |
| Saved real examples distribution | Approved snapshots/results are in ignored .cache paths | Plan lawful curated portability with fixed identity/provenance metadata; never copy secrets/checkpoints wholesale | A clean checkout can either load approved examples or show clear unavailable state; no fake substitution. |
| Membership marketing consistency | Some tier benefits imply distinct analytics/priority capacity not actually implemented | Align informative copy with true delivered features or separately scope implementation | Feature-to-entitlement audit and accurate pricing tables; no changing prices/limits silently. |
| Notifications operation | Resend/WhatsApp adapters+durable outbox+history exist; defaults off | Explicit recipient/storage/provider authorization, verified sender/template/phone and worker schedule | Idempotency/retry/backoff, no refresh-trigger sends, vendor accepted versus delivered status, signed webhooks/retention. No actual send within consolidation. |
| Hostinger production/server readiness | No server/DNS change made; Python has bounded adapter and example service only | Approved VPS inventory/staging, Node/Python/service/reverse proxy/HTTPS/env/backups/monitoring, correct shared paths | Linux resource limits, subprocess packaging, multi-process behavior, authorization, rollback/recovery/drill. Deployment is a later explicit stage. |
| Domain tradexinsights.com | User's stated intended future domain, no current ownership/DNS verification in this local task | Obtain/confirm ownership and approved DNS/Auth Site/Redirect URLs; no DNS change now | HTTPS/redirect/cookie/origin checks on approved staging; no assumption domain is configured. |
| Market commercial rights / direct-index access | Real historical ETF examples; direct SPX/NDX/DJI access unverified; broader market rights not established by API success | Official feed/vendor licensing/entitlements and actual latency confirmation | Instrument identity, level-vs-ETF USD labels, permitted display, no stale-to-live relabeling. |
| Dependency/security revalidation | Earlier tests/audits are dated snapshots | Parent reruns current tests/lint/typecheck/build/audit; report actual failures without unauthorized fixes | Exact current command/counts; no old0-vulnerability claim used as present audit result. |

## P2 — Useful improvements after core acceptance

- Broader saved instrument identity/currency support: current watchlist/holding/alert schema accepts only12 approved USD symbols. This needs reviewed additive schema and migration compatibility, not a client-only “save any ticker” button.
- More discoverable or richer empty/error states, keyboard accessibility and layout polish after actual390/768/1440 tests. Do not redesign every existing component.
- Pagination/search for admin user/content/support datasets beyond existing limits; current real adapters are finite lists, not complete enterprise operations.
- Multiple watchlists, recent-viewed persistence, real portfolio cash/transaction/performance history: currently absent. Do not imply manual holdings or virtual simulation provides these.
- Whole-market movers/trending feed, fundamental financial statements/news research beyond supplied metadata/SEC tools: current editorial highlights/curated universe are narrower. New feed/licensing/product scope required.
- Durable per-user backtest/strategy result history and portable saved examples; current simulator comparisons are client state and Python runs do not become real holdings.
- Admin settings mutation, account suspension/deletion, role assignment UI, support attachments/assignment/SLA/realtime: not existing hidden features; scope deliberately if requested.
- Research/classic-core consistency: five-agent SEC evidence and simple stock-forecast prompt are different products. Improve labels and navigation without pretending the older forecast has general web research.
- Review optional static sample layouts and historic untrusted forecast labeling. They must stay clearly examples/history, never silently replace user data.

## P3 — Future or exploratory; not mandatory for unified localhost completion

| Feature | Actual current state | Preconditions before further work |
|---|---|---|
| IBKR broker paper account | Documentation only; local paper simulator exists but has no broker client | Official access/gateway architecture, account authorization, risk/order idempotency/reconciliation, paper-only fail-closed switches, separate scope. |
| Automated real-money trading | Not implemented/disabled | Extensive separate legal/risk/operations approval after paper acceptance; never an implication of this consolidation. |
| Social account links/icons | No verified official accounts/URLs | Brand ownership decisions and actual provided account links; do not invent usernames. |
| Social publishing automation | No OAuth/post queue/adapter | Platform/API permissions, account ownership, editorial authorization and rate/safety controls; separately scoped. |
| n8n runtime/customer automation | Fixture workflow JSON exists; actual import/run unverified | Local optional installation/testing, licensing and secure networking review; no automatic paid schedule. |
| Direct index-level prediction/research review | Proxy baseline is experimental; real OpenAI index review not accepted | Direct data rights, bounded separately approved calls, retained evidence, honest efficacy evaluation and uncertainty. |
| Arbitrary strategy code upload/execution | Not supported; only approved fixed Python strategies | A separate sandbox/security design, resource/secret isolation and product decision. Not needed for current Strategy Lab. |

## Recommended sequence and external input

1. Finish the local code consolidation already assigned, preserve all original direct routes/components/auth and safe preview boundaries.
2. Run no-cost isolated functional/security/route/browser checks and fix local integration defects, with explicit mock-vs-real labels.
3. Review the complete localhost UI and saved results. Obtain any needed approved real Dev runtime/credential setup and tightly bounded provider acceptance scope.
4. Resolve source-confirmed membership/production security and legal/account-recovery gaps with reviewed additive migrations or separately scoped work; do not modify remote schema here.
5. Only after approval, prepare Hostinger staging and commercial/notification services. Future social/broker expansion is separate.

Codex can implement local integration glue, tests, documentation and mock/sandbox adapters within scope. User/external decisions remain necessary for real credentials/recipients, merchant activation/rules, legal/contact text, commercial data rights, domain/server deployment, real paid API tests and all brokerage/social operation.
