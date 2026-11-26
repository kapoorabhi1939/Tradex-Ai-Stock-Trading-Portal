# Local Admin and User Demo Preview

## Open the demo

Start the development app with `npm run dev -- --hostname 127.0.0.1`.

- Admin Preview: http://127.0.0.1:3000/demo/admin
- User Preview: http://127.0.0.1:3000/demo/member

Both routes require development mode and a loopback hostname. Production-mode requests return HTTP 404. These isolated previews do not sign anyone into the real application or grant an admin role.

## Sample content

The shared seed contains 10 Daily Calls (AAPL, NVDA, MSFT, AMZN, TSLA, META, GOOGL, JPM, XOM and CAT), 8 Market Insights, 6 recommendations and 6 movers with mini-charts. Calls include active, target-hit, stop-loss-hit and closed outcomes; two are unpublished drafts. Initially, the member sees 8 published calls and 5 recommendations; the new simulated Plus plan reveals the 6 published insights. Movers contain three gainers and three losers.

All prices, commentary, confidence, outcomes and charts are simulated fixtures. DEMO / SIMULATED disclosures appear in both previews. Users and Payments remain visible as explanatory sections without fake accounts or transaction records.

## Interactive workflows

Admin controls create, edit, delete, publish/unpublish and change the status of calls. Insight controls create, edit and publish/unpublish. Recommendations can be reordered and shown/hidden. The user view filters unpublished content and omits admin controls; completed calls appear in a separate history section.

The mode switcher opens the corresponding preview. Changes persist in browser localStorage under `tradex.local-preview.v1`. Two tabs in the same browser and origin update through storage events. Different browser profiles or origins (including localhost versus 127.0.0.1) have separate stores. Browser storage failure displays a notice and allows temporary in-memory use.

Choose **Reset Demo Data** in Admin Preview and confirm to restore the original fixtures in both views. Only the dedicated demo key is written; authentication storage is not touched. QA content was removed by reset after verification.

## Isolation

The new layer consists of `app/demo`, `components/demo-preview.tsx`, `lib/demo-preview`, scoped preview CSS and `tests/demo-preview.test.ts`. It reuses existing presentation components and call validation. It does not import the Supabase data adapter, call server actions, or market/AI providers. No Supabase migration, account, permission, transaction or real database record was changed for this task. Existing authentication, real admin/calls gates, forecasting, portfolio and alerts were preserved.

## Original preview verification (October 12, 2026)

- Automated tests: 99/99 passed, including four new preview tests. SQL tests use an isolated local PGlite test database, not Supabase.
- ESLint: passed.
- TypeScript: passed.
- Production build: passed.
- Production route smoke tests: 24/24 passed, including existing protected-route redirects.
- Actual production-mode HTTP checks: both demo routes returned 404.
- Browser calls workflow: create unpublished NVDA call; refresh persistence; member draft exclusion; publish; two consecutive edits; target-hit status; refreshed values; unpublish; delete.
- Browser insights workflow: create draft; member exclusion; publish; open member tab updates; edit; unpublish.
- Recommendation controls: move up and hide; member visibility checked.
- Reset: original counts and ordering restored, QA content removed; refresh preserved seed.
- Mode switching and section navigation exercised; six simulated SVG mover charts rendered. Users/Payments contain explanatory content only.
- Admin and member overview document widths checked at 1440, 768 and 390 pixels: no horizontal document overflow. Desktop screenshots visually inspected.
- Fresh admin/member navigations had zero console errors. Overview resource checks found zero external resource requests.
- Final source-control whitespace and preview secret checks recorded in the delivery report.

No commit, push or deployment was performed. Local screenshots and Playwright output remain ignored under `output/playwright` and `.playwright-cli`.
## Client features update
See LOCAL_CLIENT_FEATURES.md for the October 14 support, upgrade prompt, tagline and chart additions and current verification results.
