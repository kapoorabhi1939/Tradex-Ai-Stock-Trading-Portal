# TradeX local verification — November 20, 2026

This report records tests executed during the resumed unification session. It supersedes pending/runtime-unknown statements in earlier inventory snapshots. Earlier failed harness attempts are retained in ignored evidence; they are not counted as passes.

## Running application

URL: http://127.0.0.1:3000

The active root Next.js server was restarted using:
~~~powershell
npm run dev:local -- --verify
~~~

This uses real Dev Supabase authentication and persistence, not the PGlite mock-auth service. It retains .env.local untouched, targets only xukxyovhsfwpqpzlhsml, binds loopback, disables isolated-demo replacement, and blocks provider calls and outbound integrations. Therefore current quote cards may honestly show unavailable data. To deliberately use configured providers later, stop this server and run npm run dev:local after approving the required usage. Never run the legacy frontend/backend instead.

## Executed verification

| Check | Result | Evidence / limits |
|---|---|---|
| Configured and independently authenticated Dev identity | PASS | node scripts/dev-db.mjs identify; ACTIVE_HEALTHY; PostgreSQL17.11; read-only transaction on |
| Official migration history | PASS | Six versions202609100001 through202610280001; read-only queryFile(history.sql), no repairs |
| Security hardening catalog verification | PASS12/12 | docs/TRADEX_AI_HARDENING_VERIFY.sql against actual Dev; no privilege mismatches |
| Existing invariant diagnostic | PASS7/7 | hardening-invariants.sql, before approved new QA rows; no transactions/notifications or trusted legacy-cache entries |
| Complete application suite | PASS224/224 | npm test; .tools/unification/unit-final.log |
| Isolated native PostgreSQL concurrency/security suite | PASS26 groups | npm run test:security; local PG17.10; zero remote connections/provider calls; security.log |
| Dev tooling safety/stage tests | PASS8/8 | node --test tests/dev-db-safety.test.mjs tests/dev-db-stages.test.mjs |
| Python | PASS18/18 | .venv/Scripts/python.exe -m pytest python/tests -q |
| ESLint | PASS | npm run lint, no warnings after callback dependency correction |
| TypeScript | PASS | npm run typecheck; production build also typechecked |
| Production compilation | PASS | Guarded next build --webpack; Next16.4.3; .tools/unification/build.log; all routes compiled |
| Built route access | PASS35 standard +30 isolation | scripts/smoke-routes.mjs and guarded .tools/agent-preview/route-qa.mjs; route-results.json |
| Real member/admin login and refresh | PASS3 accounts | Browser form submission against real Dev; two member destinations/dashboard, UUID admin/admin |
| Member routes | PASS18 | Dashboard, markets, research/root+AAPL+agents+scanner+indices, Python, terminal, portfolio, alerts, calls, insights, recommendations, movers, support, plans, settings |
| Admin routes | PASS9 | Overview plus users, subscriptions, Daily Calls, insights, recommendations, support, notifications, AI |
| Normal-user admin denial | PASS | Redirect to dashboard; authenticated admin_overview denied42501 |
| Logout/protected/sign-in again | PASS | Seven pages redirect/login; five APIs401; saved QA support data remains |
| Authenticated own-row RLS | PASS | Two members, ten tables each; explicit foreign-owner filters return zero rows |
| Privileged worker RPC denial | PASS | Both normal members denied tradex_ai_budget_status42501 |
| Anonymous private reads | PASS | Private records inaccessible; no service credential used |
| Support isolation | PASS | New ticket invisible to other member in DB and actual page |
| Account-owned local research | PASS | Five fixture stages, refresh, owner report visible, other member report absent, forged scope ignored |
| Paid research admission | PASS denial only | Real member start requests403; no paid execution attempted |
| Shared historical sample | PASS | Explicit shared disclosure; existing JPM/JNJ Research Summary and View Expanded Research interaction both exercised without paid requests |
| Portfolio | PASS bounded | New holding and two consecutive edits; refreshed shares3.5/cost$525 match Dev; market valuation not retested |
| Watchlist | PASS bounded | New authenticated SDK insert, actual dashboard display and refresh; UI add/remove not retested without quote data |
| Alerts | PASS bounded | New UI rule persists; existing Free five-rule cap rejects sixth. No live-price evaluation |
| Support CRUD subset | PASS | UI creation, member/admin reply, priority and resolved state persist |
| Daily Calls | PASS | UI draft/publish/status/unpublish; members see published only |
| Insights/recommendations | PASS | UI create, premium publish/unpublish, Free denial and Plus visibility confirmed through DB RLS |
| Index | PASS bounded | Plus, saved SPY ETF proxy, computed estimate; Free backend403. Not direct live index coverage |
| Python runtime + terminal | PASS | Authenticated real Python execution with synthetic equity; TypeScript terminal backtest fills |
| Responsive layouts | PASS27/27 | Nine routes ×390/768/1440; document and body widths never exceed viewport |
| Mobile navigation | PASS | Opens, navigates to account Agents, closes correctly |
| Browser runtime exceptions | PASS0 | pageerror events across responsive browser flow; does not mean no deliberately denied API requests |
| Secret scan | PASS | Configured private keys plus private QA passwords/tokens compared against Git-visible text and client bundles; only file/name findings would be printed |
| Git diff whitespace | PASS | git diff --check; existing line-ending advisories are not whitespace failures |
| Runtime npm audit | REVIEW | 1 moderate Next package;7 advisories,0 high/critical; audit.json |

## Harness failures corrected or isolated

The first full unit run passed223/224: the isolated HTTP readiness test could not reach its loopback service under the restricted execution context. It passed with local socket permission, and the entire suite was rerun successfully224/224.

Early browser scripts had outdated heading/button selectors, the wrong support owner-column/table name, and a logout URL assertion that omitted signedOut=1. These harness issues were corrected and the affected flows rerun. The actual Scanner refresh defect was fixed in application code and retested successfully. The original chronological ignored acceptance.json intentionally retains those earlier failures; the final results above come from completed assertions.

Final headed localhost dashboard inspection also reported zero console errors. Two expected developer configuration warnings appeared because verification mode deliberately blanks the provider key in the child process; the actual repository-root key remains configured and unchanged.

## Not newly verified

- Signup email delivery/confirmation, password recovery or new-user creation. Existing accounts were reused; no email sent.
- Fresh quote/history/search connectivity or new real OpenAI/Anthropic generation. Provider costs were not authorized.
- Alert triggering from a live quote or missing-quote market valuations.
- Deletion of records; pre-existing records were preserved, new QA records retained.
- Profile mutation or admin membership reassignment during this session.
- Live paid multi-agent cancellation/resume; original mocked/checkpoint tests passed, no new paid run.
- Hosted/VPS behavior, domain/DNS, market licensing or production secret configuration.

## Evidence and screenshots

Ignored private browser/account state: .tools/unification/*-state.private.json. Never publish those files.

Sanitized browser snapshots and chronological assertions: .tools/unification/*.snapshot.txt and acceptance.json. Unit/security/build/audit/scan logs are alongside them.

Twenty-seven screenshots are in output/playwright/unified/. Representative files:
- user-dashboard-1440.png
- admin-dashboard-1440.png
- agents-archive-1440.png
- scanner-saved-1440.png
- trading-terminal-1440.png
- python-lab-1440.png
- index-forecast-1440.png
- member-support-390.png
- admin-support-390.png

No password form or cookie/token data was captured. Test display names and masked account identifiers may appear. Dashboard quote unavailable states are intentional in provider-blocked verification mode.

## Git and remote safety

Branch remains feat/ai-comparison-live-admin, baseline HEAD1ac3db419c58856e88d83a4624c277dc8bfeb67b. Working tree is intentionally dirty with preserved historical local changes and the current integration. No staged files, commits, pushes, deployments, database migrations or changes to Production/Vercel/VPS were made.

Separate database-write approval covered only new QA application records, not schema/ACL/roles. New editorial records were left unpublished, support resolved, and new portfolio/watchlist/alert rows retained. See TRADEX_UNIFIED_INTEGRATION_REPORT.md.
