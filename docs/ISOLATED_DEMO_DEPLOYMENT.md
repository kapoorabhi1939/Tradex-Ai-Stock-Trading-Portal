# Isolated Vercel demonstration

This task deploys the current local source, including intended uncommitted feature work, to a NEW project only:
- Account/scope: kapoorabhi1939-6023
- Project: tradex-unified-demo
- Project ID: prj_vQxa7DDo6WJlWz1iXt4dORRY4NrE
- Existing tradex-ai / tradex-ai-tool.vercel.app is not a deployment target.
- No Git commit, push, repository connection, VPS operation or database migration is part of this deployment.

## Explicit hosting boundary
TRADEX_DEMO_DEPLOYMENT=isolated is the only configured project variable, in Preview and Production.
Do not set it on the real application project.

Without that exact server setting, the original loopback-development guard remains and ordinary production /demo routes return 404. In isolated mode:
- Supabase configuration is treated as disabled even if unrelated credentials are present.
- Real password/signup actions cannot connect to Supabase.
- Real protected user/admin routes retain their auth guards and cannot be entered by changing preview mode.
- Twelve Data and external OpenAI/Anthropic provider adapters refuse calls.
- Real login notification policy is forced off.
- Live market search returns a graceful 503 without creating a database client.
- No payment or broker integration is enabled.
- Public landing, login/signup entry and pricing provide safe paths into the fixture demonstration.
- Root/demo metadata is noindex/nofollow.
- All demo state remains in tradex.local-preview.v1 for the current browser and origin only. It is not shared across visitors or with real accounts.

The research demo reuses PriceChart and ForecastComparison. Tradex's existing mathematical function is shown using only the seven existing simulated closes. Missing longer-history indicators remain unavailable. No additional price candles are fabricated. ChatGPT and Claude stay disconnected, with no invented API numbers or sources.

## Upload isolation
A dedicated snapshot under .tools/vercel-demo-20261027 is linked only to the new project. The repository itself is not linked/relinked to any Vercel project.
Files come from current tracked/untracked intended source, not a GitHub checkout.
.env*, .git, .cache, .next, node_modules, .tools, QA output and temporary artifacts are excluded.
The CLI-generated staging OIDC .env.local was removed without reading or copying its value.
The actual Vercel dry-run file inventory was checked for forbidden paths.
A SHA256 source manifest is kept in .tools/vercel-demo-source-manifest.json.
Only the dedicated staging configuration deployment/vercel-demo.json becomes its root vercel.json.
The existing authentication proxy is included unchanged in the snapshot.

Only the new project's Vercel SSO deployment protection was disabled for public fixture QA. Existing project security settings are untouched. Application authentication, server roles and RLS are not weakened.

## Feature and design changes
- Added the explicit server-only deployment setting and backend/provider kill switches.
- Added a cohesive isolated-demo landing with member/admin entry actions.
- Reused marketing header/footer with an explicit demo variant; ordinary application navigation stays unchanged.
- Pricing actions lead into the in-demo informational plans view.
- Missing live search configuration now produces a clear API response instead of an exception.
- Demo copy makes browser-only persistence clear, without claiming cross-user storage.
- Brand navigation retains the selected preview role when returning to its overview.
- Exposed the completed forecast comparison interface using honest sample Tradex calculations and disconnected external providers.
- Applied available nonbreaking dependency security fixes after the first cloud build surfaced production audit warnings.
- Removed superseded initial deployment attempts from the NEW project before the final production release. The CLI initially auto-targeted the new project's first deployment at production; it was removed and subsequent targets are explicit.

## Files changed for this task
- .env.example
- .vercelignore
- package-lock.json (security patches; package.json only if the package manager adjusts its existing range)
- lib/deployment-mode.ts
- lib/demo-preview/route.ts
- lib/demo-preview/research.ts
- lib/supabase/config.ts
- lib/market-data/twelve-data.ts
- lib/forecasts/openai.ts
- lib/forecasts/anthropic.ts
- lib/login-notifications/config.ts
- app/api/market/search/route.ts
- app/layout.tsx
- app/page.tsx
- app/login/page.tsx
- app/signup/page.tsx
- app/pricing/page.tsx
- components/marketing-shell.tsx
- components/demo-landing.tsx
- components/demo-preview.tsx
- deployment/vercel-demo.json
- tests/isolated-deployment.test.ts
- docs/ISOLATED_DEMO_DEPLOYMENT.md

Next.js may regenerate next-env.d.ts. Earlier dirty application changes are preserved and included in the deployed source; they are not newly attributed to this task.
All inventory paths are relative to C:\Users\epicg\Documents\Github\Tradex-Ai-Stock-Trading-Portal.

## Intentional limitations
All trading calls, insights, movers, tickets and notification events are simulated. Published data and editing work in the same browser/origin; another visitor has independent data. Clear site data or Reset Demo Data restores samples. There are no real users/payments/admin operations in the fixture preview. Free/Plus switching changes only the demo field; Pro/Elite remain informative. No real subscriptions, support delivery, database persistence, external AI forecasts, transactions or live trading are enabled.

Deployment IDs, exact verified URLs, security-patch versions and executed QA results are appended after final verification.
## Local integration follow-up (October 27, 2026)

This document describes the earlier isolated deployment snapshot, which has not been redeployed. The subsequent local integration removes demo-landing substitution from the real home/login/signup/pricing entry points and connects new features to actual protected member/admin routes. See REAL_APPLICATION_INTEGRATION.md for the current source, unapplied schema and remaining development-database acceptance. The optional /demo and its storage remain separate. No new deployment or production update occurred in that integration task.
