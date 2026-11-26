# TradeX unified localhost integration report

Verified November 20, 2026. Branch: feat/ai-comparison-live-admin. Baseline HEAD: 1ac3db419c58856e88d83a4624c277dc8bfeb67b. All later local work remains uncommitted.

## Outcome

The root Next.js application now provides one real Supabase login, grouped member navigation, a dashboard module hub, the existing UUID-authorized admin console, and authenticated entry points to the implemented research and simulation tools. The running URL is http://127.0.0.1:3000. This is the original application, not an isolated-demo replacement.

This is ready for local integrated review, not deployment approval. Metered agent execution remains separately disabled, account research storage is local-only, and a moderate Next.js audit finding needs resolution before deployment.

## Work recovered and preserved

The initial inventory, core/editorial/support implementations, six existing migration sources, dashboard entitlement repair, index/Python integration and embedded trading terminal were already present or being completed at interruption. No branch reset, restoration of mock authentication, migration replay or remote deployment was performed. Historical frontend/backend/prototype code remains reference material.

## Additional integration completed

| Change | Source | Actual behavior |
|---|---|---|
| Grouped navigation and dashboard hub | lib/navigation.ts; components/shell.tsx; components/workspace-hub.tsx; app/(workspace)/dashboard/page.tsx | Seventeen implemented destinations in five groups. Nested routes choose the most specific active item. All original member routes remain. |
| Research discovery links | app/(workspace)/research/page.tsx | Agents, Scanner, index forecast, Python and terminal are accessible without switching applications. |
| Authenticated Agents and Scanner | app/(workspace)/research/agents/page.tsx; research/scanner/page.tsx; components/agent-preview/workspace.tsx | Real account session; saved real research review or explicitly synthetic fixture analysis. No second lab-token login. |
| Account-scoped APIs | app/api/research/agents/{run,live,discover}/route.ts; lib/agent-preview/account-access.ts; account-handler.ts | Same-origin POST and verified Supabase identity. No client-selected user/path. Local-only execution guard; hosted execution is denied. |
| Research ownership | lib/agent-preview/account-scope.ts; account-results.ts; fixture-handler.ts; local-research-server.ts | SHA-256 project-origin/UUID namespace; account-owned fixture results and checkpoints. Checkpoint owner checked on load and cancellation. No existing global archive is reassigned to a user. |
| Shared research handler reuse | lib/agent-preview/live-handlers.ts; app/api/agent-preview/{live,discover}/route.ts | Existing discovery/study pipeline, retry/checkpoint logic, budget ledger and original preview gates preserved. Existing provider adapters reused. |
| Historical sample review | components/agent-preview/live-lab.tsx | Explicit SHARED HISTORICAL RESEARCH banner; saved JPM/JNJ research summary, comparison and expandable evidence. Opening it makes no paid calls. |
| Scanner refresh defect fixed | account-results.ts; research/scanner/page.tsx | A completed account-owned fixture report restores after refresh. Browser retest passed. |
| Dashboard entitlement repair confirmed | lib/asset-access.ts; Dashboard; research/[ticker]/page.tsx; tests/asset-access.test.ts | Instrument class/effective membership checked before protected price/history loading. Free cannot request paid categories through the Market Lens query string; unknown classification fails closed. |
| Index/Python membership integration | lib/research-entitlements.ts; app/api/index-forecast/route.ts; app/api/python-lab/route.ts | Active Plus+ needed for ETF/index datasets; Free retains equity simulation. Expired/inactive plans downgrade consistently. |
| Trading integration | app/(workspace)/strategies/algo/page.tsx; components/algo-preview/terminal.tsx | Existing SMA/EMA simulator embedded in real workspace; no broker connection. |
| Product glue | settings/page.tsx; signup/page.tsx | Billing anchor and Elite selection copy repaired. No checkout activation. |
| Guarded startup | scripts/start-local.mjs; local-verification-network.mjs; package.json | Exact Dev target, loopback port3000, original auth retained. Verification mode blocks providers, hosted/other database targets and outbound services without editing private environment files. |

## Real Dev acceptance

Independently confirmed project xukxyovhsfwpqpzlhsml is ACTIVE_HEALTHY, PostgreSQL17.11, and the owner SQL transaction was read-only. All six installed migration versions were present. All12 security-hardening verification checks passed.

Three existing dedicated test accounts were reused: two members and one UUID-role administrator. Real application login and refresh worked for each. Sign-out, seven protected pages, five protected APIs and subsequent sign-in retaining data passed. The normal member was denied /admin; the administrator loaded live operational pages. Admin overview returned three real Dev users and zero recognized revenue.

The user explicitly approved new, isolated Dev QA records. Tested:
- Plus test member: one new MSFT holding, two consecutive edits, refresh and database agreement; shares3.5, cost basis$525.
- One new MSFT watchlist item persisted and appeared after dashboard refresh. Addition used the authenticated SDK; removal was not repeated.
- One new MSFT alert persisted through the UI and refresh. The existing Free member's sixth-alert attempt was rejected.
- One UNIFY QA 20261120 support ticket: member reply, admin reply, High priority, resolved, owner visibility and other-member denial.
- One clearly synthetic Daily Call: draft hidden, publish visible, manual status change, unpublish hidden.
- One insight and one recommendation: draft hidden, published premium content denied to Free and visible to active Plus by page and authenticated RLS, then unpublished.

New editorial QA records remain unpublished; the ticket remains resolved. New holding/watchlist/alert records were retained. No pre-existing records were deleted or edited, no memberships were changed, and no cleanup was authorized. Original users/admin roles were not recreated.

## Research and trading evidence

The five fixture agents ran in order with mock reasoning and synthetic prices. The owner could reload the result; the other member could not see it. Forged scope parameters did not expose another account's checkpoint. Real provider start requests were rejected by the approval gate.

The existing historical real JPM/JNJ report opened with summary/comparison/evidence and an explicit shared-sample label. It is not a newly performed live study or private account history. Saved research is currently a latest-result/checkpoint facility, not a paginated durable Supabase research library.

The authenticated Python endpoint executed the real Python process for a synthetic-stock backtest. The trading terminal produced simulated fills. Saved SPY ETF data produced an available index-proxy forecast for the active Plus member without provider calls. Direct SPX/NDX/DJI coverage is not claimed.

## Verification and limits

See TRADEX_LOCAL_VERIFICATION.md for exact commands, evidence and test counts. Current results:224/224 app tests;26 native PostgreSQL security groups;8 Dev tooling tests;18 pytest;35 standard built route checks plus30 isolation checks; lint/typecheck/webpack production build passed. Twenty-seven responsive route/width combinations passed with zero page-level JavaScript exceptions.

No fresh Twelve Data/OpenAI/Anthropic/SEC requests were made. The real provider adapters and keys were preserved, but verification-mode price views intentionally show unavailable states. Local SUPABASE_SERVICE_ROLE_KEY is absent, so hardened external stock forecast generation cannot be demonstrated until configured privately and paid testing is approved.

The audit found one moderate vulnerable dependency package, Next.js16.4.3, with seven advisories in the audit response. An update and targeted acceptance are required before public/VPS release. No dependency upgrade was silently applied.

## Boundaries observed

No commits, pushes, deployments, DNS/VPS/Production access, new migrations, users/admin assignments, payment activity, notifications or broker orders. Existing local environment values were not changed. Account credentials, tokens, provider keys and private QA state remain ignored; no configured secret values were found in scanned source or client bundles.

Production-intended normal routes do not bypass preview gates. Metered multi-agent execution still needs a reviewed production job store, per-account admission/quota linkage, deployment approval and approved provider usage. This integration does not claim those unfinished services are production ready.
