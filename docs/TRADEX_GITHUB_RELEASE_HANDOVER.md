# TradeX unified GitHub release — November 26, 2026

## Scope and ownership

This release contains the real root Next.js application, its integrated member/admin features, five-agent research source, original Python backtesting engine, additive security migration, tests and operational documentation. Historical frontend/backend/prototype directories remain reference material. They do not replace the root application.

Release branch: `codex/unified-release-20261126` in [kapoorabhi1939/Tradex-Ai-Stock-Trading-Portal](https://github.com/kapoorabhi1939/Tradex-Ai-Stock-Trading-Portal). The branch is deliberately separate from main and the previously deployed revision. Manoj and Manish will handle hosting.

Render authorization was canceled. No Render service, hosting account, purchase or deployment is part of this release. Neither existing Vercel project is Git-linked according to the read-only pre-push inspection; the repository has no existing webhooks or Actions workflows. The only new workflow builds and tests a container on the release branch. It has no deployment, registry push, hosted service, external runtime network, real credentials or artifact upload.

## Included application

- Real Supabase signup, cookie sessions, ownership RLS and UUID-based admin roles.
- Dashboard, Markets, dynamic research/search, watchlist, portfolio and alerts.
- Twelve Data adapters/caches, independent Tradex quantitative forecasts and trusted OpenAI forecast generation/cache/quota admission. Missing optional provider credentials produce disconnected states.
- Membership/entitlement enforcement, informational plans, upgrade prompts and billing-history presentation. Payment processing is not implemented.
- Real Admin Daily Calls, insights, recommendations, support tickets and member publication/entitlement checks.
- Account-scoped five-agent research, discovery/scanning, inspectable sources and reports, index/ETF-proxy tooling and TypeScript/Python strategy simulation.
- Clearly separated and labeled demo fixtures. They do not replace Supabase authentication or the real application's routes.
- Login-notification source/outbox infrastructure; outbound delivery remains disabled.
- Six additive migration sources and the historical Dev verification/manual correction records. Do not replay installed migrations.

## Docker package

`Dockerfile` builds the root application with Next.js standalone output and runs Node24.18.0 plus Python3.14.6, NumPy2.5.5 and Pandas3.1.1. Official base images are pinned by digest. The original bounded Python subprocess and fixed strategy modules remain unchanged.

The runtime runs as UID/GID10001 under tini. `.dockerignore` allows only required application inputs; no environment file, private QA account/session, cache, screenshot, Git metadata, old prototype or local tooling is sent to the image build. No credentials or build arguments are required.

`/api/health` is a no-store liveness endpoint. It checks that Next responds, without database/provider calls. It does not claim database readiness or provider availability.

Build, where Docker is available:

~~~sh
docker build -t tradex-unified:local .
~~~

No Docker/Podman engine or WSL is installed on the current Windows machine. The public repository's standard Ubuntu GitHub Actions runner performs the image build and isolated smoke test, without publishing an image. The runtime test has no external network or published port. It checks liveness, public routes, anonymous redirects, runtime-only dummy Supabase configuration, the original Python engine for SMA/EMA/RSI in full/holdout windows, and invalid-input rejection. Actual Dev authentication/persistence was tested locally in the prior acceptance session; the container smoke test is not a fresh live-database acceptance test.

For operator-controlled local startup, create a private ignored `.env.container.local` from the reviewed variable names in `.env.example`; use only the separately approved database and matching keys. Never copy this file into the image or Git. Then:

~~~sh
docker compose up --build -d
docker compose ps
docker compose logs --tail 50
~~~

Compose exposes only `127.0.0.1:3000`, keeps a read-only root, drops capabilities and mounts private research state in a named volume. Python leases and Next caches use temporary writable mounts. Logs may contain operational data; keep them private. No Compose command was run against a VPS or hosting service.

Do not set `VERCEL` in a self-hosted container. That flag selects the separate signed native-function adapter. `TRADEX_INTERNAL_TESTING` is specifically restricted to an approved original-project Vercel Preview, not a general Docker mode; leave it off for ordinary self-hosting. Existing local-only research/live activation boundaries remain enforced. Shipping source does not authorize paid calls or activate hosted multi-agent execution.

Supabase public variables are supplied only at runtime in this image. Current authentication uses server actions/SSR; the unused browser-client helper is not part of a client bundle. The container smoke test checks that runtime configuration is read after a credential-free build. If future code introduces a browser Supabase client, review public configuration delivery before relying on runtime substitution.

## Verification and remaining work

Prior integration verification passed228 application tests,20 Python tests,26 isolated native PostgreSQL security groups,8 Dev tooling tests,35 standard route checks and30 route-isolation checks. Authenticated Dev Free/Plus/admin acceptance and responsive1440/768/390 checks are recorded in `TRADEX_VERCEL_INTERNAL_TEST_DEPLOYMENT.md` and `TRADEX_LOCAL_VERIFICATION.md`. These results do not claim fresh live provider calls, signup email delivery or hosted acceptance.

The release verification passed229/229 application tests (serial run),8/8 Dev tooling tests, ESLint, TypeScript and a standalone production build with external requests blocked. The initial parallel test run had one Python15-second cold-start timeout; the complete serial rerun passed without changing the runtime limit or engine. The built standalone server also passed35 public/protected route checks plus liveness GET/HEAD. Staged source and existing Git history were scanned against14 configured/private values and credential patterns with no findings;96 rebuilt client bundles also passed, including a check for server-only secret variable names. See the GitHub container workflow for the exact committed revision's Docker result. The dependency audit after the Next16.4.5 security update has zero runtime vulnerabilities and seven moderate development-only lint-tool findings.

Before any later hosting:
1. Review the target environment and authorize its database/secrets separately. Dev is `xukxyovhsfwpqpzlhsml`; Production was not accessed.
2. Verify Docker/runtime capacity, restart behavior, private backup/retention and the intended reverse proxy/TLS setup in the operator's environment.
3. Repeat authenticated acceptance against that environment, including real provider calls only with explicit cost authorization.
4. For hosted live multi-agent research, implement/review durable jobs, account storage and global cost/admission coordination; local filesystem budgets are not cross-instance controls.
5. Keep payments, live email/WhatsApp and real trading disabled. Complete licensing/market-display and provider approvals separately.

This GitHub release does not change Vercel, Production Supabase, DNS or the VPS. No real provider request, notification, payment or trading order is authorized by packaging or CI.
