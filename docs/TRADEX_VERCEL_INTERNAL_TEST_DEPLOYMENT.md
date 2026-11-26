# TradeX existing-project deployment preparation — November 26, 2026

## A. Deployment identity and present outcome

**No new Vercel deployment was created. The latest unified source is packaged and verified locally; hosted acceptance is NOT completed.**

The authenticated Vercel API confirms:
- Existing project: tradex-ai, prj_FCgBllfRfhPVeMSJdEhlJoRf565x.
- Team: kapoorabhi1939-6023, team_M2OlTq97KKoDLWslJ8whzYM8.
- Current plan: Hobby. No plan purchase, trial or upgrade was performed.
- Existing public URL: https://tradex-ai-tool.vercel.app — unchanged; it serves the earlier V2 revision, not this new source package.
- Existing Production/rollback deployment: dpl_1rCC3rGwCk8xzjHfo7CdwfvB6izy.
- Production deployment URL: https://tradex-2aiyqryeu-kapoorabhi1939-6023.vercel.app.
- Production state: READY; reported source commit1ac3db419c58856e88d83a4624c277dc8bfeb67b.
- Local source branch: feat/ai-comparison-live-admin; Git HEAD remains that same commit, with substantial uncommitted later implementation. No commit or push was made.
- No root project link was present. The prepared ignored source folder has a local .vercel/project.json pointing only to the original tradex-ai project. The separate tradex-unified-demo project was not changed.
- Existing project configuration reports Next.js, Node24.x, no Git link, and no Vercel Authentication protection configured. No hosted environment/protection setting or Production alias was changed.

### Hosting restriction

Vercel's published [Terms of Service, Hobby Plan](https://vercel.com/legal/terms) restrict Hobby to personal or non-commercial use. They do not state an exception for temporary private commercial development/testing. Given this project's stated commercial/team purpose, permission for this use could not be established.

This is a policy/permission gate, not an observed CLI build/deployment rejection. No deployment was attempted in contradiction with that condition. The user declined purchases and upgrades; none were performed or requested again.

Proceed on the existing team only after Vercel confirms that the intended temporary use is permitted, or another suitably authorized existing resource becomes available. No additional project was created to evade the restriction.

### Traceable application source

The prepared runtime upload includes all44 current page.tsx files,11 Next API handlers and the new native Python handler, with the original authenticated application and navigation. It excludes legacy frontend/backend/prototype projects, environment files, private research/cache, auth state, screenshots, database exports and temporary QA tools. Source SQL remains in the repository; no migrations run during deployment.

Source tree SHA-256:
2eded07c6cf009cd2f04b9caff55c6c97690b99d2ba1118c7b45de418448ed31

Archive:
.tools/vercel-internal-20261126/tradex-unified-preview-2eded07c6cf0.zip

Archive SHA-256:
7e1c19b1714fd50374c93e0fa5eb54a5ce696937e09a311a2bfff87effc4525c

The278-file manifest is .tools/vercel-internal-20261126/source-manifest.json. A separate TypeScript check of the staged source passed. Git HEAD alone does not identify this package.

## B. Supabase, authentication and credentials

The application still uses Supabase. The owner-level read-only probe confirmed TradeX Dev xukxyovhsfwpqpzlhsml is ACTIVE_HEALTHY on PostgreSQL17.11. All six installed migration versions are recorded and all12 hardening verification checks pass.

Both the configured publishable credential and the newly configured SUPABASE_SERVICE_ROLE_KEY were accepted by Dev endpoints. The service credential was verified with an Auth admin read, without displaying user records or credential values. No Production Supabase connection was attempted.

The existing three dedicated accounts were reused: Free member, active Plus member and UUID-role administrator. All three passed real login, refresh persistence, logout and subsequent protected-page denial against the **local production build** with Preview policy. These are not hosted Vercel results.

Additional current read-only checks:
- Ten owner-scoped tables checked for each ordinary account; no foreign-owner rows returned.
- Non-admin admin_overview calls denied42501.
- Existing MSFT holding3.5 shares at150 cost, watchlist item, alert321.25 and resolved QA support ticket/three messages remain in Dev.
- Other member cannot retrieve that ticket's messages.
- Admin reads live Dev operations with zero recognized revenue.

No additional application records, users, memberships or admin roles were created/modified. Auth sign-in/logout has its normal session-management effects. No new authentication emails were sent.

### Registration and redirects

Dev currently requires email confirmation. Its global disable_signup setting is false. The new internal-testing application mode blocks registration server-side and presents an access-request message; it also refuses authenticated accounts whose UUID is not explicitly approved.

This does not change Supabase's global signup setting. Disabling direct backend signup requires separately approved Dev Auth configuration. No such remote change was performed.

The original real signup implementation remains available outside internal-testing mode. No new-user/email-confirmation round trip was run. Existing email-confirmation Site URL/redirect allowlists and password-recovery implementation still need review after an approved stable hosted URL exists. No remote Auth configuration was changed. Existing password login works without an email-redirect round trip.

## C. Feature verification and restrictions

**None of the following is newly HOSTED AND FULLY VERIFIED.** The table distinguishes local proof from hosted restrictions.

| Major feature | Current evidence | Hosted status |
|---|---|---|
| Original homepage, pricing and unified dashboard | Production build; real member navigation through18 routes;17 grouped destinations retained | Prepared, not deployed |
| Free/Plus/admin authentication | Real Dev login, refresh, logout and role checks passed locally | Hosted acceptance pending |
| Accounts, settings and membership | Actual account/plan reads and active Plus UI verified | Prepared; payment activation absent |
| Portfolio/watchlist/alerts | Retained Dev records and ownership verified; existing calculation/alert/security regressions passed | Prepared; no new live-price evaluation |
| Stock research, Tradex Forecast, charts and indicators | Existing engines/adapters preserved; automated tests pass | IMPLEMENTED BUT RESTRICTED: provider requests/data blocked in internal mode |
| OpenAI/Claude stock forecasts | Existing independent provider logic and atomic quota/provenance protections preserved | IMPLEMENTED BUT RESTRICTED: no paid calls; no fabricated forecasts |
| Five-agent Scanner/research | Actual five fixture stages, rankings, Research Summary and Expanded Research exercised in built app | Fixture path prepared; live provider execution restricted |
| Research sources/evidence | Existing labeled synthetic/archived fixture evidence reused | No private research or licensed market snapshots uploaded |
| Saved private research/history | Original local/self-hosted account-scoped files preserved | Durable hosted storage not implemented; Preview fixture results are page memory only and disappear on refresh |
| Live study/discovery/checkpoint recovery | Existing local pipeline preserved | IMPLEMENTED BUT RESTRICTED; no in-memory lock claimed as distributed safety |
| Index forecasting | Existing SPY/QQQ/DIA calculations, calendar, experiments and tests retained | Restricted until approved datasets/display; no old November observations presented as current |
| Algorithmic terminal | Original synthetic candlesticks, SMA/EMA, fills, replay and accounting retained; regressions pass | Prepared; hosted interaction tests pending |
| Python Lab | Real Python SMA/EMA/RSI, holdout and exact runner parity verified; signed HTTP handler tested | Native adapter implemented; actual Vercel Python build/routing/execution unverified |
| Daily Calls/Insights/Recommendations | Original authenticated publication, UUID admin and premium RLS retained; admin pages/read data verified | Prepared; no public access, new publishing writes or compliance activation |
| Support | Existing private ticket/status/replies verified read-only; member/admin views load | Prepared; no new remote CRUD writes |
| Movers | Existing selected-universe/provider ranking retained | Provider displays restricted; not an exchange-wide feed |
| Admin management | Seven admin subroutes plus overview and real Dev data/permissions verified | Prepared; mutation testing requires separate scope |
| Notifications/payments/trading | Existing interfaces preserved | Disabled; checkout and real brokerage execution not implemented |

## D. Hosting compatibility implemented

### Internal access and provider restrictions

New lib/internal-testing.ts accepts only the original Vercel project, Preview environment, exact Dev project and explicit tester UUIDs. requireUser, server login and research APIs enforce that policy. UUID-based administrator checks remain separate and unchanged.

Internal registration is disabled in the application. noindex headers/robots are added. These controls supplement deployment protection; they do not replace it.

Market restriction now runs **before reading a populated process/disk cache**, not just before a network call. A behavioral adapter test seeds the cache, enables internal mode and confirms no cached prices or additional requests escape. Both model factories also refuse dispatch in internal mode. Original provider operation outside that mode is preserved.

Preview agent fixtures do not write checkpoints/results into the deployment filesystem. Live/legacy historical sample endpoints remain restricted. No global private saved archive was copied into public fixtures.

### Genuine Python adapter

New api/python-backtest.py is a native file-based Python handler using the original python/backtesting/engine.py and python/strategies implementation. Root requirements.txt contains runtime NumPy/Pandas only.

The Next API still verifies authentication, effective plan, supported inputs and approved source before dispatch. It signs the precise user/config/candles body using a server-only secret and a short-lived HMAC. The worker rejects missing/tampered/expired/foreign-account requests and invalid strategies. Limits include600KB input,2000 bars,2MB output,15-second gateway/function bounds and a strategy allowlist.

The worker semaphore is **instance-local**, not a global concurrency or quota system. It does not make provider calls or write application records. Repeated signed pure computations do not create paid AI usage.

The original bounded local/VPS subprocess remains functional. No JavaScript calculation was relabeled Python.

Actual local evidence:
- SMA/EMA/RSI × full/holdout: six signed adapter outputs exactly equal original Python runner outputs.
- Native HTTP handler: seven checks passed, including real SMA/EMA/RSI responses, missing signature/foreign account rejection and invalid strategy rejection.
- Local Python version3.14.6;20 pytest tests pass.

Before a real protected Vercel run, validate Python dependency packaging/platform runtime and configure the private Vercel automation authorization needed for server-to-server calls through deployment protection. VERCEL_AUTOMATION_BYPASS_SECRET must never be sent to a browser or put in a public URL. Hosted worker execution is not claimed.

Official compatibility reference: [Python functions in /api](https://vercel.com/docs/functions/runtimes/python/api-directory).

## E. Environment configuration and security

An ignored **per-deployment** environment file was prepared locally. It was not uploaded to Vercel and .env.local was not overwritten.

It contains Dev configuration, approved tester UUIDs, a generated private Python signing secret and disabled integration flags. OpenAI/Anthropic/Twelve Data keys are intentionally not copied for this restricted package. No changes were made to the existing Production or shared Preview environment entries.

The old project has environment entries scoped to both Production and Preview. Do not overwrite those shared entries with Dev values. Use reviewed Preview/per-deployment overrides once deployment is permitted.

Next.js and eslint-config-next are pinned to16.4.5, the smallest matching security release. [Official security release](https://nextjs.org/blog/november-2026-security-release).

Runtime npm audit: **0 vulnerabilities**. Full development-inclusive audit: **7 moderate development-tool findings**, involving minimatch and TypeScript ESLint dependencies;0 high/critical. These lint-tool dependencies are not part of the production runtime. No audit fix --force or unrelated major upgrade was used.

Secret scan found no configured private keys, QA passwords or tokens in selected source/client bundles. The source package was also scanned before copying. No environment/auth-state/cache/private research files are in the archive.

No real paid provider calls, new hosting purchases, payment events, notifications or broker orders were executed. No actual billing reconciliation is claimed.

## F. Verification results

All tests below were actually executed in this preparation session:

| Check | Result |
|---|---|
| Complete app regression suite, final source |228/228 PASS |
| Python pytest |20/20 PASS |
| Native PostgreSQL AI/RLS/quota/alert security |26 groups PASS, isolated local PG17.10 |
| Dev tooling safety/stage tests |8/8 PASS |
| Real Dev hardening verifier |12/12 PASS |
| Standard built-route smoke checks |35 PASS |
| Built-route isolation checks |30 PASS |
| Signed Python adapter original-runner parity |6 comparisons PASS |
| Actual native Python HTTP handler |7 checks PASS |
| ESLint |PASS |
| TypeScript, root and staged source |PASS |
| Production build under restricted Preview configuration |PASS, Next16.4.5 Webpack |
| Runtime npm audit |0 vulnerabilities |
| Secret scan / Git diff whitespace |PASS |
| Real Dev account browser acceptance |PASS for tested local built-app flows |
| New research responsive layout |1440/768/390, no document overflow |
| Hosted build/logs/browser/performance |NOT RUN: no permitted new deployment |
| Hosted screenshots |NONE; local images are explicitly separate |

One browser harness attempt stopped at an ambiguous Sign out selector on Settings, where two legitimate logout buttons exist. The selector was scoped to the account menu, and remaining checks resumed successfully. No application defect or hidden test pass is inferred from that initial failed attempt.

Ignored evidence is under .tools/vercel-internal-20261126/. The two browser result files preserve the first attempt and resumed passes.

Local-only screenshots: output/playwright/vercel-preparation-local/. They include member/admin dashboards and research widths. They are not represented as Vercel screenshots and contain no password/cookie/token values.

## G. Remaining work

1. Resolve the Vercel usage permission gate without an unapproved purchase. No new Preview URL can be reported yet.
2. Enable appropriate Preview deployment protection before upload; the existing project's recorded protection is currently disabled. Do not make the Preview public.
3. Apply only reviewed per-deployment/Preview Dev environment overrides. Validate protected Python routing and runtime on Vercel.
4. Perform actual hosted member/admin, performance, console/network and responsive acceptance. Local checks do not substitute for it.
5. Obtain approval before any new Dev account, record mutation, email or Auth configuration change.
6. Review Site URL/redirects against the final approved URL and complete controlled email-confirmation testing.
7. Implement/review durable account research jobs, checkpoints and global paid-provider admission before enabling hosted live research. Any database migration requires separate approval.
8. Confirm market-data licensing and authorize a bounded real-provider test. Current hosted-style fixtures do not establish live model/provider acceptance.
9. Review remaining development-tool advisories and the previously noted admin membership-expiry update behavior; no SQL repair was applied.
10. Production Supabase, Docker/VPS, DNS and tradexinsights.com remain separate tasks for explicitly authorized owners.

A no-cost alternative was identified: [Render Free web services](https://render.com/docs/free). They support Node/Python but sleep after15 minutes of inactivity, have resource/storage limitations and require a new service/access setup. This is a candidate, not a verified drop-in replacement; nothing was provisioned because the user requested no additional infrastructure.

## H. Team handover and decision

**NO-GO for claiming the latest application is online. GO for reviewing the verified source package locally.**

No hosted testing link was created. The existing public URL still serves the earlier revision. Do not send it to the team as though it contains the unified updates.

Once permitted, use the package's original-project link and reviewed Preview configuration. Keep the Production alias unchanged. Grant Vercel access through its protected-deployment controls; supply individual authorized Supabase Dev accounts separately and update the server UUID allowlist. Admin role assignment requires separate approval. Never share admin credentials or automation-bypass tokens in this report/chat.

Hobby's current Vercel Authentication documentation allows only one external access requester per account, another team-sharing limitation. [Access documentation](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication).

Suggested eventual walkthrough: member login → dashboard → research/Scanner fixture stages → summary/Expanded Research → terminal → configured Python → portfolio/watchlist/alerts → support/membership → logout; admin then verifies users, memberships, editorial and ticket access.

Architecture/startup/hosting details are in TRADEX_VPS_APPLICATION_HANDOVER.md. No commits, pushes, migrations, Production/Vercel settings changes, DNS/VPS work or deployments were performed.
