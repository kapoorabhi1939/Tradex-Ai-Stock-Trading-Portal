# Hosted research integration — verification

December 9, 2026 (Asia/Kolkata). Local work only; no commit, push, deployment or remote database operation.

## Outcome

The existing application now has a separately configured self-hosted internal research mode. Simulations and real Python backtesting can be deployed for authenticated, UUID-authorized CIO/admin accounts without enabling paid providers or requiring another database migration. Real multi-agent provider execution is implemented behind additional gates and the prepared M7 quota extension; it remains disabled pending separate approval.

| Area | Actual verification | Result |
|---|---|---|
| Regression suite | All `tests/*.test.ts` with local loopback access, bounded concurrency | 238/238 PASS |
| Final targeted tests | Hosted policy/quota/history, unified account research and research-tool entitlement tests after the final quota lifecycle guard | 18/18 PASS |
| Real PostgreSQL | New isolated loopback cluster; all M1–M6 plus prepared M7 executed locally; seven security/concurrency scenarios | 7/7 PASS |
| Mixed quota concurrency | 24 simultaneous forecast/research reservations on Free allowance 2 | Exactly 2 admitted, 22 denied |
| Idempotent completion | 20 concurrent successful research completions | One consumption; no double charge, no forged forecast row |
| Quota failure/expiry | Started expiry, ambiguous failure, repeated refunds, cross-account attempts, ordinary forecast reservations | PASS |
| Membership enforcement | Plus 10, expired/inactive paid plans fall back to Free 2; existing asset-class gates retained | PASS |
| Worker RPC authorization | PUBLIC/anon/authenticated denied; service role only; SECURITY DEFINER with empty search path | PASS |
| Production build | Actual Linux Docker standalone Next.js 16.4.5 webpack build, including TypeScript and route generation | PASS |
| ESLint | Full application/components/libraries/tests; final quota module/test checked again | PASS |
| TypeScript | `npm run typecheck`, plus final Docker build type checking | PASS |
| Production dependency audit | `npm audit --omit=dev` | 0 vulnerabilities |
| Compose | Official Compose v5.8.1 binary with published SHA256 verification; exact Compose file parsed against isolated dummy configuration | PASS |
| Container routes | Existing public/protected/missing-route smoke script against the network-isolated production container | 35/35 PASS |
| Container security/Python | Liveness/public routes, protected tool pages, six execution/history APIs rejecting anonymous and wrong-origin requests, legacy preview denial, non-root Python | 30/30 PASS |
| Real Python in Docker | Fixed synthetic AAPL fixture through `/opt/venv/bin/python -I -B python/runner.py` with Pandas/NumPy | PASS |
| Durable state | Checkpoint bytes retained after replacing the container against the same named volume | PASS |
| Missing storage | Hosted research enabled without its dedicated volume | Startup correctly rejected |
| Resource settings | Read-only root, UID 10001, one CPU, 2 GiB memory, 128 PIDs, no external network during QA | PASS |
| Resource sample | Local smoke-test container after requests | About 148.7 MiB; not a sustained-load/peak-memory guarantee |
| Secret scan | Git-visible source/new files compared privately with configured local private values; no private key blocks | PASS, no matching values |
| Client bundle | No OPENAI/TWELVE/service-role keys or research/admin access-secret/allowlist variable names in final `.next/static` | PASS |
| Git whitespace | `git diff --check` | PASS |

Final local image: `sha256:ac554b6e4517a7bd61fdb788e2d3a2d0934545f97565f4fca9d963a6cfa782dc` (`tradex-hosted-research:qa`). No image was published. Build inputs exclude environment files, backups, local state and test artifacts.

The initial sandboxed full-suite run could not fetch its own loopback test service (`EACCES`); the same complete suite passed with authorized local-network access. No product authentication change or test expectation relaxation was used to resolve it. Docker probes were corrected to send an Origin matching their actual loopback HTTP transport. Canonical hosted Host/Origin checks are tested separately at the policy layer.

## What changed

- Added fail-closed production Docker policy and explicit server-side CIO UUID admission; reused the authoritative database administrator predicate.
- Retained local/Vercel preview restrictions and all original authentication/application behavior; the new mode does not set `NODE_ENV=development` or impersonate localhost.
- Removed the unconditional local-only account-research block for correctly configured hosted internal sessions.
- Decoupled synthetic Python/index execution from market-display/provider approval; added unmistakably labeled synthetic index scenarios without fabricating historical/live prices.
- Reused the existing actual five-agent live workflow, scanner, provider adapters, budgets and checkpoints; added server-side monthly quota admission before the first OpenAI dispatch.
- Added prepared service-only M7 start/completion RPCs that share M6 quota locking/expiry/accounting without manufacturing forecast records. Monthly allowance numbers and subscription prices are unchanged. The proposed new research-consumption policy is documented for approval.
- Added durable project/account-scoped history for agent simulations, live studies/discovery, index calculations, Python tests and canonical synthetic terminal backtests. Added history viewing/download and bounded artifact retention.
- Added one cross-process filesystem compute lease across advanced workflows and restart-safe daily/minute market-credit ledgers for new uncached research requests.
- Added a persistent market-cache volume, mandatory durable research mount validation, CPU/RAM/PID limits and bounded Python memory.
- Corrected synthetic-output labels and hid the shared local-only archive action in hosted mode.

Implementation is concentrated in `lib/hosted-research-*`, `lib/research-storage.ts`, `lib/research-compute.ts`, `lib/research-market-budget.ts`, the existing `lib/agent-preview` handlers, the existing index/Python APIs and workspace components, the new `/api/research/history` route, `Dockerfile`, `compose.yaml`, and `deployment/container-entrypoint.mjs`. The six applied migration files were not changed.

## Deliberately unverified or awaiting approval

- No authenticated hosted CIO/admin browser session was exercised against this new code. Production continues running its existing deployment. The local production container used no provider/Supabase credentials and no external network.
- Actual host proxy headers/stream timeouts, volume mapping/ownership and sustained 1-vCPU VPS capacity require the separately approved deployment smoke test. Local Docker execution proves the image/engine path, not the remote host configuration.
- No paid OpenAI/Twelve Data call was made. Provider behavior is covered by existing mocked SDK/adapter tests. A bounded real-provider acceptance run requires explicit commercial/market-data and spending approval.
- `202612090001_hosted_research_quota.sql` is prepared and locally tested, not applied remotely. Paid agent execution fails closed until the reviewed quota extension is installed and configured. Simulation-only deployment does not need M7.
- The five index evidence panels remain deterministic; optional metered OpenAI index review is still not exposed through the account index endpoint. Direct index feeds remain unavailable; ETF proxy values must not be described as index points.
- One replica and explicit stale-lease recovery are required. These files are private durable storage on the host, not an encrypted shared/distributed history service. Operator backups and disk monitoring remain necessary.
- No notifications, payments, broker orders, memberships, administrator assignments, users, Production/Dev database records, Hostinger/VPS settings, DNS or hosted environments were changed.

## Handover

Exact staged environment configuration, deployment commands, resource assumptions, M7 review scope, backup/rollback and stale-lease procedures are in [HOSTED_RESEARCH_DEPLOYMENT.md](HOSTED_RESEARCH_DEPLOYMENT.md).

Local repeatable checks:

```powershell
node --import tsx --test --test-concurrency=2 tests/*.test.ts
node scripts/test-hosted-research-db.mjs
npm run lint
npm run typecheck
npm audit --omit=dev
git diff --check
```

The SQL test harness creates a new isolated loopback PostgreSQL cluster and never reads `.env` files. It requires the existing local PostgreSQL test tools. Docker QA artifacts, logs, dummy configuration, preserved synthetic volumes and source fingerprints remain ignored under `.tools/hosted-research/`; no credentials are needed for that container test.

Working branch remains `codex/unified-release-20261126`, HEAD `78fd6be27ca81fd2205222c08b71f0e854d7b7b8`. All intended changes remain uncommitted for review.
