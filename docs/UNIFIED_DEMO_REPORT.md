# Unified Tradex Demo — Local Development Report
Date: October 20, 2026

## Open and navigate
Entry: http://127.0.0.1:3000/demo

The default is Member Preview. The header switches to Admin Preview and back without authentication, logout or account creation. This changes presentation of fixtures only; it never creates a Supabase session or grants a real role. Common sections survive a mode switch. Admin-only sections fall back to the member overview.

Each section is a real client navigation URL, for example:
- /demo?mode=member&section=overview
- /demo?mode=admin&section=calls
- /demo?mode=member&section=insights
- /demo?mode=member&section=research
- /demo?mode=member&section=plans
- /demo?mode=member&section=support
- /demo?mode=admin&section=notifications

Refresh and browser navigation retain the current mode/section. All five older preview URLs now redirect into this entry. Both the parent layout and redirect/page helpers use the same server-side development/loopback guard. No demo API or mock authentication endpoint was added.

## Audit of existing implementation
| Area | Existing implementation found | Consolidation / boundary |
|---|---|---|
| User dashboard | Protected workspace; Supabase watchlist/holdings; Twelve Data assets/quotes | Demo overview reuses the existing preview dashboard, editorial fixtures, shared UI and same-store counts. No live user data is loaded. |
| Admin dashboard | Server role RPC and live Supabase overview/users/memberships | Real routes untouched. Preview counts come from shared calls, tickets, insights, recommendations, membership and simulated login history. No fake customer/revenue counts. |
| Daily Calls | Real member/admin pages, server actions and a prepared role/calls migration; fully interactive local editor/store | Reused local create/edit/delete/publish/status controls and member publication projection. Real DB functionality was not exercised or migrated. |
| Insights | Protected product insights/plan surfaces plus eight editable preview fixtures | Existing preview create/edit/publish controls retained; unpublished content remains absent from Member Preview. Full preview details retain the simulated Plus gate. |
| Recommended Stocks | Real admin placeholder plus functional fixture ranking/visibility | Reused reorder/hide/show controls in one shell. The real unfinished page remains unchanged. |
| Gainers/Losers | Real admin placeholder plus six sample movers and mini-charts | Same existing fixture values and clear SIMULATED disclosure. No claimed live prices or verified performance. |
| Plans / prompts | Shared Free/Plus/Pro/Elite plan configuration; existing Free prompt policy | Added an in-shell informational plans view using the same prices/benefits. Free/Plus selection changes only the shared demo field. No checkout or billing. |
| Support | Shared local tickets, user conversation view and admin queue | Reused repository interface, create/reply/priority/status/filter functionality. No real ticket read or write. |
| Research | Dynamic protected instrument route, market cache, Tradex/OpenAI forecasting and existing Recharts PriceChart | Preview reuses the chart and seven existing mover samples. Added contextual sample quote display. Real forecasting/provider code unchanged; preview does not generate a live or fabricated AI forecast. |
| Tagline | Existing editable reduced-motion-aware BrandTagline | Reused in the demo overview, preserving the public homepage implementation. |
| Users / payments | Existing protected real administration; preview explanatory empty sections | Kept visible and explicitly outside the simulation. No fictitious accounts, payments or working-looking fake CRUD. |
| Demo infrastructure | One existing localStorage store, several route wrappers, client section state | Preserved the namespace and data, replaced disconnected wrappers with guarded redirects and URL-driven navigation. |

Only lib/demo-preview/store.ts accesses localStorage for these features. The single key remains tradex.local-preview.v1. It contains calls, insights, recommendations, movers, tickets, sample plan/prompt history and simulated login events. Older stored data gains defaults for the new field without discarding prior editorial changes. Real auth storage is never touched. Legacy calculation fixtures remain separate regression-test infrastructure; they are not substituted into the live provider path.

## Functional versus simulated
All demo data is simulated. The interactions are functional: local CRUD, publication filtering, status changes, ranking, visibility, support conversations, plan switching, popup dismissal/frequency policy, chart exploration and reset. They persist in the same browser/origin and update another open tab through storage events.

The base seed includes 10 calls, 8 insights, 6 recommendations, 6 movers, 3 fictional tickets and 2 simulated login events. Free is the initial sample plan. Users/payments are explicitly unfinished simulation surfaces with no fabricated records. No trading, brokerage, paper-trading, autonomous agent or payments integration was added.

Reset Demo Data in Admin Preview restores all of the seed, including Free membership, empty prompt history and the two original notification events.

## Login notification foundation
The server action schedules a background hook only after successful password authentication. The hook independently validates the authenticated identity and session via Supabase Auth, hashes event/actor identifiers, and can enqueue service-only durable jobs when explicitly enabled. It does not run on reloads, routine navigation, token refresh or failed login. Failures do not alter a successful login or its existing destination.

Prepared adapters: Resend email and Meta WhatsApp Cloud API approved-template messaging. Credentials/destinations remain server-only. Default mode is off; authorization and storage flags must also be enabled separately. A manual worker is provided, with bounded provider timeouts, retry limits and safe fixed error output. No scheduler, public notification API or deployment configuration was added.

The new migration is prepared only, not applied. It provides durable session deduplication, five-minute actor throttling, channel uniqueness, leases, bounded retry/backoff and anon/member denial. Ambiguous WhatsApp sends are not replayed automatically. API acceptance is submitted, never falsely called Sent/delivered.

In Admin Preview, the explicit simulator creates only fictional events with Simulated channel states. Seed Pending Configuration rows illustrate missing setup. Repeated clicks within five seconds are limited. No real login or message is produced.

Full provider/configuration/security notes and official sources: docs/LOGIN_NOTIFICATIONS.md.

## Bugs / gaps fixed
- No common /demo landing page: added.
- Independent route wrappers and section reset on refresh: consolidated into query-based navigation and guarded aliases.
- Mode switching discarded context: now retains common sections and safely normalizes member navigation.
- Upgrade actions left the demo: informational plans are now available inside its shell.
- Inconsistent User/Member naming and duplicated page title: corrected.
- Sidebar button-specific styles: extended consistently to real navigation links, including responsive overflow handling.
- Missing sample notification history and derived operational counts: integrated into the existing store/overview.
- Research preview lacked instrument context: added sample price/company/change without generating new candles.

## Executed verification
- Full automated suite: 108/108 passed.
- ESLint: passed.
- TypeScript: passed.
- Production build: passed.
- Existing route smoke tests: 24/24 passed.
- Actual production-mode HTTP checks: /demo, admin notification query and all five legacy preview URLs returned 404.
- Development aliases: all five redirect to the canonical /demo mode/section.
- /admin?mode=demo and /dashboard?mode=admin still redirect to login without a real session.
- Notification worker executed with explicit process-only off/false flags: disabled, processed 0.
- Provider tests used injected HTTP mocks only. SQL/RLS/dedup/throttle/lease/retry tests executed only in isolated PGlite, not Supabase.
- Browser: /demo entry; mode switching both directions; plan view retained on refresh; Plus selection persisted and suppressed Free prompts; dismissal/frequency suppression passed.
- Browser: created an unpublished NVDA call; member draft exclusion; publication/status updates reached the open member tab; refresh persistence; target edit to $137; no member admin controls.
- Browser: unpublishing an insight reduced published member cards from six to five immediately.
- Browser: recommendation move put MSFT first for members; hiding it removed it and reduced visible cards to four.
- Browser: all six sample movers and mini-charts rendered.
- Browser: support ticket created by member appeared in admin queue; admin replied, assigned High priority, resolved and filtered; member received the reply/status and refresh retained the ticket; the other fictional persona remained hidden.
- Browser: simulated login button created one event; rapid second click was limited; refresh retained exactly three events; no false Sent labels; observed resource requests were local-only.
- Browser: reused research timeframe switched from seven to three samples; SMA overlay rendered without external requests.
- Source credential-pattern scan: zero matches.
- Notification secret/destination configuration names in production client JavaScript: zero.
- git diff --check: passed. Environment and QA output remain ignored; nothing staged.

Final responsive/reset/console results are recorded in the delivery addendum below.

## Exact files changed in this task
Existing dirty work from earlier OpenAI/admin/demo stages was preserved. The following inventory identifies this task's edits/additions; it is not a claim that all other working-tree files are clean.

- .env.example
- app/actions/auth.ts
- app/globals.css
- app/demo/layout.tsx
- app/demo/page.tsx
- app/demo/admin/page.tsx
- app/demo/admin/support/page.tsx
- app/demo/member/page.tsx
- app/demo/member/help/page.tsx
- app/demo/member/research/page.tsx
- components/ui.tsx
- components/demo-preview.tsx
- components/demo-upgrade.tsx
- components/demo-plans.tsx
- components/demo-login-notifications.tsx
- lib/demo-preview/model.ts
- lib/demo-preview/fixtures.ts
- lib/demo-preview/store.ts
- lib/demo-preview/navigation.ts
- lib/demo-preview/route.ts
- lib/demo-preview/login-events.ts
- lib/login-notifications/types.ts
- lib/login-notifications/core.ts
- lib/login-notifications/config.ts
- lib/login-notifications/providers.ts
- lib/login-notifications/outbox.ts
- lib/login-notifications/server.ts
- scripts/deliver-login-notifications.ts
- supabase/migrations/202610200001_login_notification_outbox.sql
- tests/client-features.test.ts
- tests/login-notifications.test.ts
- tests/login-outbox.test.ts
- docs/LOGIN_NOTIFICATIONS.md
- docs/UNIFIED_DEMO_REPORT.md

## Remaining integration requirements / limits
Real email/WhatsApp delivery is unconfigured and unverified. It needs separately authorized destinations, Resend sender/domain/key, WhatsApp Business phone/token/supported version/approved two-parameter template and recipient requirements. The new durable outbox schema must be reviewed and applied only to an explicitly approved separate development database first. Production operation additionally needs worker scheduling/monitoring, retention policy and verified delivery webhooks before any Sent claim.

Real support persistence still needs the separately approved Supabase adapter/schema/RLS. Existing real role-based admin/Daily Calls also depend on their earlier migration work; no such migration was applied or checked against the possibly-production project. No authenticated real-user sign-in or paid market/AI request was performed in this task. Auth/forecast preservation was checked through source review, regression tests and protected-route smoke checks.

No real account, permission, subscription, payment, ticket or other Supabase record was changed. No existing Supabase migration was applied. Nothing was committed, pushed or deployed; the live website and production configuration were not modified.
## Delivery addendum
- Plans and Login Notifications passed document-width checks at 390, 768 and 1440 pixels. Research passed at 390 pixels. No horizontal document overflow was observed in these checks.
- Final desktop member and notification screenshots were visually reviewed. Fresh member/plans/notification consoles had zero errors/warnings.
- The created QA Daily Call was deleted through its confirmation control.
- Reset restored 10 calls, 8 insights (6 published), 6 recommendations with AAPL first, 3 tickets, 2 seeded notification events, Free membership and empty prompt history. The QA ticket was removed. The other open tab immediately showed Free; refresh retained the restored state.
- Development server remains on http://127.0.0.1:3000/demo. The temporary production QA server was stopped after route checks.
- Working tree remains intentionally uncommitted on feat/ai-comparison-live-admin; no files are staged. Ignored browser screenshots/logs are not part of the source inventory.