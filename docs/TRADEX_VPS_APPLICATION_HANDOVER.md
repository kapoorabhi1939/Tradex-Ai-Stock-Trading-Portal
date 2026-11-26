# TradeX application handover — November 26, 2026

This is application documentation for Manoj and Manish, not an executed VPS/Docker deployment. This document records the earlier pre-release snapshot. For the subsequent GitHub-only release and Docker package, see [TRADEX_GITHUB_RELEASE_HANDOVER.md](TRADEX_GITHUB_RELEASE_HANDOVER.md). The older statements below about uncommitted source and absent Docker/health configuration are historical.

## Runtime and source

The repository root is the real Next.js application. The historical frontend/backend/prototype folders are reference implementations and must not replace it. Current branch feat/ai-comparison-live-admin contains uncommitted integration work beyond Git HEAD1ac3db419c58856e88d83a4624c277dc8bfeb67b.

The prepared original-project Vercel source archive and exact source hash are recorded in TRADEX_VERCEL_INTERNAL_TEST_DEPLOYMENT.md. It includes all44 current pages and the integrated member/admin application. No Git release was created.

Next.js16.4.5; matching eslint-config-next16.4.5. Node22+ required, Node24.18.0 tested; existing Vercel project selects Node24.x.

Python3.14.6 tested locally. Core runtime dependencies are NumPy2.5.5 and Pandas3.1.1. python/requirements.txt additionally includes pytest and exchange_calendars for tests/calendar generation. requirements.txt at root is the smaller native-function runtime list.

## Local/self-hosted commands

~~~powershell
npm ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r python/requirements.txt
npm run dev:local -- --verify
~~~

The guarded local command binds127.0.0.1:3000, uses only approved Dev Supabase, blocks providers and keeps notifications/payments/trading disabled. It does not alter .env.local.

For deliberately approved provider use, npm run dev:local retains locally configured providers/budgets. Provider API calls require their own authorization.

Production/self-hosted compilation:
~~~text
npm run build -- --webpack
npm start -- --hostname 127.0.0.1 --port 3000
~~~

Run from the full repository with the approved Python modules and interpreter present. On Linux configure TRADEX_PYTHON_EXECUTABLE to the trusted virtualenv interpreter. Do not set VERCEL on a VPS: that variable selects the separate native-function adapter.

No Dockerfile, system service, reverse proxy, DNS, VPS or custom-domain configuration was installed/modified here.

## Environment names — values remain private

- NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: intended project's public client configuration.
- SUPABASE_SERVICE_ROLE_KEY: same-project server-only trusted AI persistence. Never use NEXT_PUBLIC for it.
- TWELVE_DATA_API_KEY: server-only market provider.
- OPENAI_API_KEY and existing model settings: server-only; adapters/prompts preserved.
- ANTHROPIC_API_KEY: optional; absent means disconnected.
- TRADEX_PYTHON_EXECUTABLE: self-hosted/local interpreter only.
- TRADEX_INTERNAL_TESTING, TRADEX_INTERNAL_TEST_USER_IDS: strict original-project/Dev Preview policy, not Production configuration.
- TRADEX_PYTHON_WORKER_SECRET: server-only HMAC between Next and native Python handler.
- VERCEL_AUTOMATION_BYPASS_SECRET: private server-side deployment-protection authorization, if required for protected inter-function calls.
- TRADEX_AGENT_EXTERNAL_AUTHORIZED / TRADEX_AGENT_OPENAI / TRADEX_AGENT_TWELVE_DATA / TRADEX_ACCOUNT_AGENT_LIVE_ENABLED: existing live agent gates; remain false in restricted hosted tests.
- TRADEX_INDEX_FORECAST_ENABLED / TRADEX_PYTHON_ENABLED / TRADEX_MARKET_DISPLAY_APPROVED: explicit feature/display approvals.
- LOGIN_NOTIFICATIONS_MODE / LOGIN_NOTIFICATIONS_AUTHORIZED / LOGIN_NOTIFICATIONS_STORAGE_ENABLED: off/false for testing.
- TRADEX_DEMO_DEPLOYMENT: off for the real unified application.

Do not copy the old shared Vercel Production environment into Dev, overwrite working .env.local, or copy Dev values into Production entries. The prepared runtime environment is private and excluded from the source archive. No hosted environment values have been changed.

## Supabase and authorization

Authorized Dev: xukxyovhsfwpqpzlhsml. Active, PostgreSQL17.11, six migrations verified, hardening12/12.

Ordered existing sources:
1.202609100001_tradex_mvp.sql
2.202609160001_tradex_v2.sql
3.202610070001_admin_roles_daily_calls.sql
4.202610200001_login_notification_outbox.sql
5.202610270001_editorial_support.sql
6.202610280001_ai_security_hardening.sql

These are already installed in Dev. Do not replay them or run an untargeted Supabase migration push. Production schema status/access remains outside this task and requires separately approved verification.

Real Supabase Auth/session cookies protect member routes. user_roles UUID authorization and tradex_is_admin protect administration. TRADEX_ADMIN_EMAILS is obsolete for current authorization; do not restore it. RLS and narrowly scoped RPCs remain authoritative.

Existing Dev Free/Plus/admin accounts work locally. Creating team accounts, assigning admin, changing memberships or sending verification emails requires separate approval. Do not send credentials in reports.

## Research, storage and worker limitations

Live local research uses account/project-scoped .cache/tradex-agent-lab files, checkpoints and a local spending ledger. Preserve that local/self-hosted behavior. These files may be private and are never upload fixtures.

Restricted Vercel mode runs the five-role deterministic fixture pipeline without filesystem persistence or provider access. Summary/expanded outputs are labeled synthetic/mock. Browser results are ephemeral; no durable hosted history is claimed.

Live multi-agent jobs need durable account-scoped job/result storage, global admission, resumable execution and cost accounting before hosted activation. Process memory and local files do not provide cross-instance locks or durable serverless history. Any new database objects need reviewed additive migrations and explicit approval.

Twelve Data's ordinary memory cache is instance-local. Internal testing denies data before cache reads; no unapproved historical snapshot is bundled. Do not assume per-instance rate counters are a global provider budget.

## Python execution paths

Self-hosted/local: lib/python-lab/runner.ts spawns the trusted python/runner.py with a minimal environment, validated JSON, resource bounds and15-second timeout. Original SMA/EMA/RSI/backtest mathematics remain.

Vercel: app/api/python-lab still authenticates and checks effective membership/input, then the runner selects lib/python-lab/hosted.ts. It signs the exact user/config/candles payload for api/python-backtest.py. Native Python invokes the same original engine; no JavaScript substitution.

Unsigned/direct/foreign-account/expired/tampered calls fail closed. Only fixed strategies are permitted; no script paths/code are accepted. Input600KB,2000 bars, output2MB; gateway/function maximum15 seconds. Concurrency semaphore is one per Python instance, not global.

Actual Vercel native dependency packaging, protected routing and execution still need hosted validation after the plan-permission gate is resolved. Missing native configuration returns an unavailable error rather than silently running an unsupported Node subprocess. Local signed-adapter parity passed6 cases; real loopback native HTTP passed7 checks.

## Health, operations and release checks

There is no dedicated readiness endpoint. Use HTTPS/login and protected API status checks plus operator-only Supabase diagnostics. Do not treat a public landing-page200 as database or Python readiness. No health probe should trigger a paid forecast.

Current executed tests:228 app tests,20 pytest,26 native PG security groups,8 tooling tests,35 standard route and30 isolation checks. Lint/typecheck/build and staged-source typecheck pass. Runtime dependency audit0; seven moderate development-only lint-tool findings remain.

Source/client secret scan and package credential scan pass. Current work remains unstaged/uncommitted. No hosted verification, load/capacity test or Production release is claimed.

Keep payments, email/WhatsApp delivery, brokers and real-money trading disabled. See the main deployment report for policy gating, exact source artifact and outstanding work.
