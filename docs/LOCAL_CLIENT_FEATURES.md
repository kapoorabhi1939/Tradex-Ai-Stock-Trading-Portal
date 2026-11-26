# Local Client Feature Demo — October 14, 2026

## URLs
- Admin Preview: http://127.0.0.1:3000/demo/admin
- Member Preview: http://127.0.0.1:3000/demo/member
- Help & Support: http://127.0.0.1:3000/demo/member/help
- Support Tickets queue: http://127.0.0.1:3000/demo/admin/support
- Interactive sample chart: http://127.0.0.1:3000/demo/member/research
- Public brand tagline: http://127.0.0.1:3000/
- Informational plans: http://127.0.0.1:3000/pricing

Run npm run dev -- --hostname 127.0.0.1. Preview routes require development mode and a loopback host; the guard remains in app/demo/layout.tsx. No login or role grant is performed by the simulated preview. The real /admin and /calls remain protected.

## Completed features
1. Daily Calls reuse the existing shared demo adapter, editor, validation and publication filter. The original 10 sample calls contain drafts and varied manually assigned statuses. Admin create/edit/delete/publish/unpublish/status controls modify local fixtures; member cards omit admin controls. Outcomes are illustrative, not historical live recommendations or a performance record.
2. Free-to-Plus upgrade prompts use the actual Plus entry from lib/plans.ts: $9.99/month, Free benefits, 10 monthly AI comparisons, ETF/index research, up to 20 alerts, and Tradex Insights. They appear only on an explicit Explore Plus action in the overview/insights preview. They are not shown to demo Plus members. At most one dialog per 24 hours and three per seven days can open; dismissals and frequency history survive refresh. Escape and Not now close the accessible native modal and restore focus. View Plans leads to /pricing. Daily Calls are not claimed as a configured Plus benefit. Providers still require connection; no billing is implemented here.
3. Help & Support lets the sample member create tickets, select a category, see conversations and send follow-ups. Admin can inspect all sample tickets, filter statuses, reply, set priority, and resolve or reopen tickets. Admin replies set Awaiting member; member follow-ups reopen. Three labeled seed tickets use fictional local personas. The member projection excludes the other fictional persona's ticket. Never enter real personal information: localStorage is not secure production ticket persistence.
4. The homepage has an editable, gently scrolling tagline in components/brand-tagline.tsx. It pauses on hover and stops for prefers-reduced-motion.
5. The existing Recharts PriceChart now supports timeframe selection, hover tooltips, a keyboard-accessible range brush, an observation slider, and an optional simple moving average. The real Research chart receives the same existing provider history and calculates a 20-observation SMA from it, without fetching anything new. The local chart preview reuses the seven existing mover fixture values and a 3-observation sample SMA, with prominent SIMULATED labels and sample observation names. It does not fabricate provider candles. Empty history displays an honest unavailable state.

## Shared state and reset
All new demo state lives alongside calls/insights/recommendations in the existing tradex.local-preview.v1 browser key. Older saved editorial fixtures are extended with default tickets, Free plan and empty prompt history without discarding them. Corrupt ticket data is validated before rendering. Same-browser, same-origin tabs receive storage-event updates; browser profiles and localhost versus 127.0.0.1 have separate stores.

The Demo membership selector changes only a simulated Free/Plus setting. Reset Demo Data in Admin Preview restores the original fixtures, three tickets, Free and empty reminder history. It never clears authentication storage or writes real subscriptions. QA requests and editorial edits were reset.

## Verification actually executed
- Complete automated suite: 103/103 passed. An existing provider test initially failed during Windows temporary-folder cleanup; bounded retry fixed the test race without changing the provider implementation. The complete suite then passed.
- Final targeted preview/client-feature tests: 8/8 passed.
- Final ESLint, TypeScript and production build: passed.
- Existing production-mode route smoke checks: 24/24 passed, including unauthenticated redirects for auth-protected admin, calls and research routes.
- Actual production-mode requests: all five /demo URLs returned 404.
- Ticket creation and refresh persistence; admin reply, High priority, resolution and status filter; member cross-tab update, conversation visibility and follow-up reopening exercised. Other fictional persona hidden from member list.
- Free dialog displayed actual Plus benefits; Not now dismissed and restored focus; immediate and refreshed attempts suppressed; demo Plus removed prompts and exposed published sample insights; plan survived refresh.
- Chart timeframe (seven to three observations), SMA, observation slider and visible hover tooltip exercised. Two ArrowRight presses on the range brush narrowed the sample window to observations 3–7.
- Daily Calls draft publication, status Target Hit and target edit to $181 for GOOGL appeared in member view with zero admin controls. Unpublication/reset restored original drafts. Existing create/delete workflows remain covered by the preview regression tests and prior browser acceptance.
- Reset restored 10 calls, 3 tickets, Free, empty reminder history and removed the QA ticket.
- Member Help and sample Chart document widths passed at 390 and 768 pixels; desktop visual review and modal centering verified separately. Admin Support mobile layout checked. No paid provider request was used for these views.
- Public tagline animation was checked with actual reduced-motion browser emulation: animation became none. Escape dismissed the upgrade dialog and returned focus; the centered desktop modal and 390px width were verified.
- Final Help desktop width was 1440px with document width 1425px. Fresh Help/home/chart browser consoles had zero errors/warnings. Final preview source secret and whitespace checks recorded at delivery.
- Auth/provider regression tests and route protection were exercised; authenticated live Supabase login and paid AI journeys were intentionally not rerun for this simulated feature task.

## Files added or extended in this task
- app/demo/member/help/page.tsx, app/demo/admin/support/page.tsx, app/demo/member/research/page.tsx
- components/demo-support.tsx, components/demo-upgrade.tsx, components/brand-tagline.tsx
- components/demo-preview.tsx, components/charts.tsx
- lib/demo-preview/model.ts, fixtures.ts, store.ts, support.ts, upgrade.ts
- lib/chart-history.ts
- app/page.tsx, app/globals.css
- tests/client-features.test.ts, tests/market-adapter.test.ts
- docs/LOCAL_DEMO_PREVIEW.md, docs/LOCAL_CLIENT_FEATURES.md

Prior uncommitted OpenAI/admin work and unapplied migration files were preserved.

## Remaining integration requirements
SupportTicketRepository defines a clean boundary for a future server adapter. A real integration needs an approved Supabase schema, authenticated ownership derived server-side, member/admin RLS and authorization, and server-backed replies/status updates. No schema was applied or real ticket read. Production upgrade prompts require actual membership context and durable preference policy; real subscriptions/payments are not changed by the demo. Premium Daily Calls entitlement must be explicitly defined before enforcing it in production.

No environment values, API keys, permissions or real database records were changed. No migration, commit, push or deployment was performed. The live website remains unchanged. Screenshots and QA output stay ignored under output/playwright.