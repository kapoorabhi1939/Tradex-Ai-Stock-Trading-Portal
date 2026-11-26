# Admin foundation + Daily Calls verification

Local implementation on feat/ai-comparison-live-admin. Nothing committed, pushed or deployed. Existing OpenAI/forecast edits were preserved. No environment values changed in this task.

## Implemented

Supabase user_roles contains user/admin roles keyed by Auth UUID. Migration preserves existing database admins and seeds new signups as user regardless of metadata. Server-side role checks protect every admin route, data loader and call mutation; RLS protects direct API access. Role assignment/revocation is documented as an owner-only SQL operation.

Admin Daily Calls supports create, edit, publish/unpublish, manual status changes and confirmed permanent deletion. Closed/expired statuses retain history. Forms enforce coherent long/short entry, target and stop levels, with optional confidence, second target and notes. Saved field values refresh without losing the success message.

Member /calls displays only published calls. Drafts are hidden by both query filtering and RLS. Admin-authored calls are separate from existing AI forecasts. Existing live Users and Payments views remain; Recommended Stocks and Top Gainers / Losers are explicitly upcoming.

## Executed checks

| Check                                          | Result                 | Scope                                                                                                                                                          |
| ---------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full automated tests                           | PASS 95/95             | Includes executable migration/RLS and existing provider/forecast regressions                                                                                   |
| Migration/RLS                                  | PASS                   | All three migrations executed in isolated PostgreSQL/PGlite; role escalation, draft isolation, unauthorized writes, CRUD/status and admin revocation exercised |
| Routes                                         | PASS 24/24             | Public availability, protected anonymous redirects including new routes, expected 404s                                                                         |
| ESLint                                         | PASS                   | Final source/test tree                                                                                                                                         |
| TypeScript                                     | PASS                   | Final source/test tree                                                                                                                                         |
| Production build                               | PASS                   | Next 16.3.8, final local source tree                                                                                                                           |
| npm audit --omit=dev                           | PASS 0 vulnerabilities | Patched sharp 0.35.5 and source-map-js 1.2.2; no forced upgrades                                                                                               |
| Source secret scan                             | PASS                   | Actual private .env.local values absent from changed sources; no private artifacts tracked                                                                     |
| git diff --check                               | PASS                   | No whitespace errors                                                                                                                                           |
| Authenticated authorized admin access | PASS | Real admin sign-in redirected to /admin; /admin/daily-calls accessible, migration setup message shown |
| Admin shell responsiveness | PASS | Daily Calls setup state at 390, 768 and 1440 pixels; no document overflow |
| Authenticated normal-user admin denial         | PASS                   | /admin/daily-calls redirects to /dashboard?notice=admin-required                                                                                               |
| Member /calls setup/error state                | PASS                   | Missing table renders actionable setup message                                                                                                                 |
| Member shell responsiveness                    | PASS                   | /calls setup state checked at 390, 768 and 1440 pixels, no document overflow                                                                                   |
| Existing real research/Twelve Data             | PASS                   | AAPL $335.34, 260 historical candles and technical indicators loaded                                                                                           |
| Existing real OpenAI forecast                  | PASS                   | gpt-5.6-luna returned AAPL 7-day $339.50 and 30-day $343.00; refreshed result retained generation time and showed cached                                       |
| Forecast independence/comparison               | PASS                   | Tradex $339.09 / $347.13 and ChatGPT shown separately; strong agreement; Claude not connected                                                                  |
| Browser provider security                      | PASS                   | No browser requests to OpenAI, Anthropic or Twelve Data; research console errors 0                                                                             |
| Supabase Daily Calls browser CRUD              | PENDING                | Requires development migration; normal-user and admin sessions are now available; isolated SQL CRUD tests are not a substitute                                                                 |
| Admin form/populated-call responsive visual QA | PENDING                | Requires development migration; normal-user and admin sessions are now available                                                                                                               |

Normal-user login during this task was performed by the user in the local browser. The user also signed into the separate local admin browser. Admin login redirected to /admin and authorized access to /admin/daily-calls worked. At testing time the configured Supabase database did not yet contain daily_calls. The new UUID-role behavior is verified against the migration in isolated PostgreSQL; hosted-development role acceptance is pending migration application. Normal-user denial above exercised the existing database admin predicate before that replacement migration was applied.

The final compiled client bundle scan checked 23 files: no private environment values and no server-only credential/configuration variable names were found.

The full development dependency audit reports five high-severity entries in the ESLint fast-glob / micromatch / braces dependency chain. npm proposes a major downgrade to eslint-config-next 14.2.35 as its automatic fix; that incompatible change was not applied. The production-only audit remains clean. These development-tool advisories remain an explicit follow-up.

## Manual configuration and remaining acceptance

See ADMIN_DAILY_CALLS.md. Apply 202610070001_admin_roles_daily_calls.sql only to a development Supabase database, never to a database shared with the live app during this local-only phase. Existing seeded database admins are preserved by the migration. Additional admin assignment uses an existing Auth UUID and owner-only SQL.

Then complete real browser create, two consecutive edits/refreshes, publish, normal-user visibility, unpublish isolation, status updates, deletion and direct Supabase RLS probes. Verify authorized admin access and populated layouts at desktop/tablet/mobile. The implementation is not claimed fully accepted until those checks run.

## Exact files changed in this task

New:

- app/(workspace)/calls/page.tsx
- app/actions/daily-calls.ts
- app/admin/daily-calls/page.tsx
- app/admin/error.tsx
- app/admin/gainers-losers/page.tsx
- app/admin/loading.tsx
- app/admin/payments/page.tsx
- app/admin/recommended-stocks/page.tsx
- components/daily-call-card.tsx
- components/daily-call-editor.tsx
- lib/daily-calls.ts
- lib/daily-calls-server.ts
- supabase/migrations/202610070001_admin_roles_daily_calls.sql
- tests/daily-calls.test.ts
- tests/daily-calls-ui.test.ts
- docs/ADMIN_DAILY_CALLS.md
- docs/ADMIN_DAILY_CALLS_REPORT.md

Updated:

- app/(workspace)/layout.tsx
- app/actions/auth.ts
- app/admin/layout.tsx
- app/admin/settings/page.tsx
- app/globals.css
- components/admin-shell.tsx
- components/shell.tsx
- docs/TRADEX_V2_ARCHITECTURE.md
- lib/admin-live.ts
- lib/admin.ts
- lib/validation.ts
- proxy.ts
- scripts/smoke-routes.mjs
- tests/product-shell.test.ts
- package-lock.json

Other existing dirty forecast files, .env.example and package.json changes predated this task and were preserved. Ignored local build, cache and Playwright artifacts were generated for verification.
