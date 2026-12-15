# Hosted research and backtesting — local preparation

Prepared December 9, 2026 (Asia/Kolkata). No Production/Dev database changes, hosted deployment, Git commit/push, real provider call, payment, notification or broker operation was performed for this work.

## Application behavior

The original authenticated application remains the application. These changes reuse its five-agent pipeline, scanner, Twelve Data adapters, index baseline, synthetic terminal, Python engine and M6 quota system.

| Feature | Hosted internal mode |
|---|---|
| AI Research Agents | Authenticated simulation; own saved studies/checkpoints; separately approved provider execution |
| Market Scanner | Synthetic scan/research independently of providers; existing bounded multi-stock provider workflow after approval |
| Index Forecasting | Clearly labeled synthetic ETF-proxy scenarios; active Plus/Pro/Elite required; real Twelve Data observations require market approval |
| Trading Terminal | Existing authenticated synthetic replay/backtesting; optional private server-recalculated saved simulation for authorized testers; no broker connector |
| Python Strategy Lab | Actual in-container Python/Pandas/NumPy; synthetic AAPL/TSLA/NVDA independently of provider/display approval; existing asset-class membership checks |
| Saved execution history | Account/project-isolated private JSON artifacts, bounded retention, download, separate durable checkpoints and budget ledgers |

Direct SPX/NDX/DJI feeds remain honestly unavailable unless an independently verified provider listing is implemented. Index calculations use ETF proxies, not index points. The synthetic index scenarios are generated prices on a fixed historical calendar, not historical observations or present forecasts. The five index review panels are deterministic evidence summaries; the account index route does not claim to run OpenAI review. Equity five-agent research remains the existing actual tool-using model pipeline when enabled.

## Authorization and isolation

`TRADEX_RESEARCH_RUNTIME=self-hosted` is independent of the older Vercel-only `TRADEX_INTERNAL_TESTING` setting. It requires `NODE_ENV=production`, a canonical HTTPS origin, no Vercel/Netlify/isolated-demo mode, and an absolute private data path. No localhost impersonation or development-mode production bypass is used.

The server validates the real Supabase user. Existing UUID-based `tradex_is_admin` determines administrator access. Additional CIO testers must be explicitly listed by Supabase user UUID in the server-only `TRADEX_RESEARCH_TEST_USER_IDS`. User metadata, client-supplied account IDs, email allowlists and lab bearer tokens cannot confer hosted account access. A failed role lookup denies access. Other account features are not put behind this tester allowlist.

POST execution/history requires same-origin checks and the configured canonical Host/Origin; conflicting forwarded hosts are rejected. The reverse proxy must preserve the original Host. APIs and history are no-store. Legacy unauthenticated local preview endpoints stay unavailable in production.

Membership gates still apply to testers and administrators. Index/ETF research requires an active eligible membership; expired/inactive plans fall back to Free. CIO status does not grant a paid plan or unlimited quota.

## Persistence and compute

The Compose `research-data` named volume mounts `/app/.cache/tradex-agent-lab`; the entrypoint rejects enabled hosted research if that dedicated mount is missing or unwritable. UID/GID 10001 owns the image's state directories. New research directories/files use 0700/0600 permissions and atomic replacement. Nothing is served from a public directory.

Account paths hash the configured Supabase project origin plus authenticated user UUID. The API never accepts a scope/path from a client. Shared local historical samples are not exposed by hosted mode. Files are not production database rows or an encrypted multi-tenant object store: the application and trusted host administrators can read them. Back up the volume privately; restrict host access and use the host's disk encryption if required.

History retains 20 results per tool/account (at most 2 MB per artifact). This bounded history policy prunes older artifacts in the new history directory only; checkpoints and budget ledgers are not pruned. The provider market cache has its own `market-data` volume. Neither volume may be removed during redeployment/rollback.

One filesystem compute lease serializes fixture runs, live agent work, Python and index calculations across cooperating Node processes on this volume. Run one web replica on this VPS. A stream disconnect or cancellation interrupts research and retains available checkpoints. A crash leaves a lease closed for explicit operator recovery; reopening history does not acquire compute or trigger paid calls.

Python accepts fixed validated strategy parameters and bounded candle JSON, never user code, module paths or shell commands. It receives a stripped environment without API/database credentials, uses `-I -B`, one numerical thread, a 15-second parent timeout, 12-second CPU limit, 768 MB address-space limit, bounded input/output and no core dumps. Python input identity/result/config checks remain in place.

Compose caps the web container at 1 CPU, 2 GiB RAM, 128 PIDs, Node old-space 768 MB, read-only root, dropped capabilities and no-new-privileges. This leaves approximately half of the 4 GB host RAM for the OS, reverse proxy and operating margin. The measured idle QA sample is not a sustained load-test guarantee. Build off the VPS where practical; do not contend a production 1-vCPU instance with an active build and research run.

## Stage A: simulation-only internal deployment — requires deployment approval

Do not run these commands on the VPS until separately authorized. Use the **existing** application checkout, Compose project name and private environment file. Do not create a new website, change DNS or replace the existing Supabase settings. Review `docker compose ls` and the existing deployment's Compose labels to preserve its project name/volume mapping; do not print container environment values.

Privately add only these settings to the existing environment source used for Compose interpolation/runtime. Keep the three existing provider/server keys unchanged. Do not commit that file.

```dotenv
NODE_ENV=production
TRADEX_DEMO_DEPLOYMENT=off
TRADEX_INTERNAL_TESTING=false
TRADEX_RESEARCH_RUNTIME=self-hosted
TRADEX_RESEARCH_ENABLED=true
TRADEX_RESEARCH_ORIGIN=https://tradexinsights.com
TRADEX_RESEARCH_DATA_DIR=/app/.cache/tradex-agent-lab
TRADEX_RESEARCH_TEST_USER_IDS=<approved CIO Supabase UUIDs, comma-separated>
TRADEX_PYTHON_ENABLED=true
TRADEX_INDEX_FORECAST_ENABLED=true
TRADEX_RESEARCH_PAID_APPROVED=false
TRADEX_RESEARCH_MARKET_REQUESTS_APPROVED=false
TRADEX_MARKET_DISPLAY_APPROVED=false
TRADEX_RESEARCH_QUOTA_SCHEMA=
TRADEX_ACCOUNT_AGENT_LIVE_ENABLED=false
TRADEX_AGENT_EXTERNAL_AUTHORIZED=false
TRADEX_AGENT_OPENAI=false
TRADEX_AGENT_TWELVE_DATA=false
LOGIN_NOTIFICATIONS_MODE=off
LOGIN_NOTIFICATIONS_AUTHORIZED=false
LOGIN_NOTIFICATIONS_STORAGE_ENABLED=false
```

The placeholders are configuration instructions, not literal UUID values. For Compose, the shown `${...:-false}` settings come from the `--env-file`/shell interpolation environment; setting them only in a different service `env_file` will not override those defaults. Use the existing private file consistently. Secrets are runtime-only: never pass them as Docker build arguments or print `docker compose config` output.

After approval, in the existing deployment directory:

```bash
# Set this to the VERIFIED existing Compose project name, not an invented new project.
export COMPOSE_PROJECT_NAME='<existing Compose project name>'
chmod 600 .env.container.local
docker compose --env-file .env.container.local config --quiet

# Preserve the current image and record its digest privately before building.
docker tag tradex-unified:local tradex-unified:before-hosted-research
# Back up existing named volumes privately while the existing service is stopped.
# See the volume snapshot procedure below. Do NOT use `down -v`.
docker compose --env-file .env.container.local build web
docker compose --env-file .env.container.local up -d --no-deps --force-recreate web
docker compose --env-file .env.container.local ps
curl --fail --silent https://tradexinsights.com/api/health
```

Use the actual existing private environment filename/image name if different. Building from this checkout remains subject to explicit release/deployment approval; no commit or upload has been made by this task. Keep the prior image until acceptance is finished. The Compose port remains loopback-only `127.0.0.1:3000`; retain the existing HTTPS proxy.

For streaming, the existing proxy must retain `Host $host`, set forwarded host consistently, disable response buffering on research routes and allow at least 240 seconds for reads (300 seconds recommended). A complete existing Nginx location may include `proxy_http_version 1.1`, `proxy_set_header Host $host`, `proxy_set_header X-Forwarded-Host $host`, `proxy_set_header X-Forwarded-Proto $scheme`, `proxy_buffering off`, and `proxy_read_timeout 300s`. Merge into the reviewed existing configuration; do not blindly replace its TLS/auth/body-size settings. This task did not read or modify VPS configuration.

Stage A requires **no additional Supabase migration**. It enables no paid requests. Existing ordinary Stock Research/forecast integrations keep their existing settings; the new research switches control these advanced workflows only.

## Stage B: real advanced research — separate approvals required

Prepared additive migration: `supabase/migrations/202612090001_hosted_research_quota.sql`. It has **not** been applied to Dev or Production. It creates two service-only SECURITY DEFINER functions with empty search paths, preserving all 23 tables and existing policies. It reuses M6 quota-account advisory locking, reservations and expiry; it neither replays M1–M6 nor changes prices, plans or allowance numbers.

Reviewed file SHA256: `fc9d892d35be5f4cff35ad2397e9172b4587a9119643078dce53abc469e74e7f`. Expected catalog delta: 36 to 38 application functions; no table, policy, index or trigger additions. Strict M6 inventories must be extended for these two intended functions rather than treating them as an unexpected object or replaying M6.

Proposed accounting policy for approval: one provider-backed workflow attempt (including a deliberate resume) uses **one existing monthly AI allowance** shared with external forecasts (Free 2, Plus 10, Pro 40, Elite 100). Individual agent requests within that attempt are additionally constrained by the existing per-run/daily/experiment dollar ledgers. Reopening results, checkpoint inspection, fixture simulations and synthetic backtests do not consume monthly AI quota. Provider failures after dispatch are conservatively charged when billing is uncertain; unused reservations expire/refund under M6. This adds research consumption to the existing allowance; it does not silently invent a new unlimited pool.

Research reservation models use a `research/v1/` namespace. Admission and start occur before the first OpenAI dispatch. The start wrapper extends only eligible research reservations to five minutes for the maximum 210-second workflow. Completion stores an artifact digest and charges atomically/idempotently without creating a fake forecast row. Existing forecast completion still requires its strict normalized forecast/provenance schema. Missing RPCs, denied quota or unavailable enforcement stop dispatch.

Before any remote application, separately approve the exact target, back up/verify M1–M6/history and existing data, review the migration fingerprint, use the established explicitly targeted official CLI workflow for **M7 only**, then run `scripts/dev-db-sql/hosted-research-verification.sql` and relevant prior invariants. Rehearse on Dev before Production. Never use an untargeted CLI push or rerun old migrations.

After the schema and accounting policy are separately approved and installed, additional server settings needed for a specifically approved paid test are:

```dotenv
TRADEX_RESEARCH_QUOTA_SCHEMA=v1
TRADEX_RESEARCH_PAID_APPROVED=true
TRADEX_RESEARCH_MARKET_REQUESTS_APPROVED=true
TRADEX_MARKET_DISPLAY_APPROVED=true
TRADEX_ACCOUNT_AGENT_LIVE_ENABLED=true
TRADEX_AGENT_EXTERNAL_AUTHORIZED=true
TRADEX_AGENT_OPENAI=true
TRADEX_AGENT_TWELVE_DATA=true
TRADEX_AGENT_RUN_USD=0.25
TRADEX_AGENT_DAILY_USD=1
TRADEX_AGENT_OPENAI_BUDGET_USD=0.25
TRADEX_AGENT_MARKET_CREDITS_PER_MINUTE=1
TRADEX_AGENT_MARKET_CREDITS_PER_DAY=15
```

Also retain/configure privately: existing `OPENAI_API_KEY`, `TWELVE_DATA_API_KEY`, a same-project **server-only** `SUPABASE_SERVICE_ROLE_KEY`, `TRADEX_AGENT_ACCESS_TOKEN` (existing server-only 32–200 printable-character secret), the approved `TRADEX_AGENT_SEC_USER_AGENT` contact, and a supported explicitly reviewed `TRADEX_AGENT_OPENAI_MODEL`. These are never client props. Model prices in the existing allowlist must be reviewed before approving a dollar limit; static estimates cannot guarantee future provider prices. Keep all experiment/day budget slots across restarts; do not clear them to bypass approval. The experiment budget is a total reserved cap, not an automatically replenished monthly balance.

Real market-only index/Python history can be authorized independently of OpenAI by approving commercial market display and market-request credits while leaving every AI switch false. Daily/minute research credit reservations are persisted before uncached dispatch; cached data is reused. The default one-credit/minute setting may require a retry after the first uncached index-series fetch; it never skips the cap to load daily and intraday series simultaneously.

## Operational recovery and rollback

1. Disable all paid/research execution switches first; preserve existing environment file privately with mode 0600.
2. Stop only this Compose web service. Confirm no other replica or Node/Python process uses the research volume.
3. Snapshot the actual research and market volumes to access-restricted files outside Git. With the service stopped, an existing local image can archive each volume using a temporary non-networked, read-only mount: `docker run --network none --read-only --user 0 --mount type=volume,src=<verified-volume>,dst=/source,readonly --entrypoint tar tradex-unified:local -C /source -czf - . > <private-backup-path>.tar.gz`. Use `umask 077`, verify the archive (`tar -tzf ... >/dev/null`) and record its SHA256. Do not put backups under a web-served directory. This is a volume backup, not a Supabase backup.
4. Restore the previous private Compose/env files and retag `tradex-unified:before-hosted-research` to the image name used by the existing Compose file; start with `up -d --no-build --no-deps --force-recreate web`. Retain both volumes and all budget/history files. Never run `down -v`, prune volumes, reset a database or clear budgets.
5. M7 is additive and may remain unused by the old application. Do not drop functions or reverse database changes automatically.
6. Stale compute lease recovery: only after stopping **all** processes using the volume, archive and remove just `/app/.cache/tradex-agent-lab/compute-active` from the verified private volume. Never steal the lease based on a timestamp/PID or delete account directories/budget slots. The Python lock under `.cache/python-lab` is tmpfs and disappears on recreation; the durable shared lease deliberately does not. Restart with paid switches disabled, open the saved checkpoint and review remaining budget before explicitly resuming.

No automatic outbound notifications, payment processing, broker orders or scheduled paid scans were introduced.

## Acceptance after an approved deployment

- Ordinary non-allowlisted account: advanced internal tools/API/history denied; existing core pages still work.
- CIO UUID and real UUID-based administrator: fixture scanner and five-agent workflow, synthetic index (eligible plan), Python strategies and terminal save work without any provider calls.
- Two existing accounts: artifacts/checkpoints cannot cross account or project scopes; history downloads contain only the owning account's output.
- Recreate the container without removing volumes: history/checkpoints/budgets remain; interrupted work does not auto-restart or re-dispatch.
- Confirm memory/CPU/PID bounds, health and proxy streaming/cancellation on the actual VPS.
- Only after separate commercial/provider/schema approval: one explicitly budgeted research attempt, cache reuse, quota usage, reconnect/cancel/retry, and a denied exhausted allowance. Hosted authenticated acceptance is still required; local mock/SQL-role tests do not certify Production browser sessions.
