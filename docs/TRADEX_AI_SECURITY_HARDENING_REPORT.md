# TradeX AI security hardening — local implementation and acceptance

Status: IMPLEMENTED LOCALLY; APPROVED MIGRATION APPLIED TO TRADEX DEV AND VERIFIED 12/12 ON OCTOBER 29, 2026. Runtime acceptance remains paused.
Target for any future approved database operation: TradeX Dev `xukxyovhsfwpqpzlhsml` only.
Branch: `feat/ai-comparison-live-admin`. Existing HEAD remains `1ac3db419c58856e88d83a4624c277dc8bfeb67b`.

## Root causes and corrections

| Finding | Severity / root cause | Local correction |
|---|---|---|
| AI quota admission | HIGH. Request-local usage checks preceded paid dispatch; symbol/provider claims deduplicated work without reserving a shared monthly budget. Concurrent requests could all observe the same allowance. | PostgreSQL user-wide transaction advisory lock, durable monthly consumed/reserved ledger, idempotent reservation and single-winner start before provider I/O. Both external providers share the budget. |
| Forecast integrity | HIGH. Authenticated callers could execute legacy recording RPCs with caller-chosen payload, sources and expiry; previously stored rows lacked trusted provenance. | Retire legacy RPC execution, server-only generation/persistence, validated provider receipt and normalized payload, reservation-bound provenance and server-computed 45-minute maximum TTL. Legacy rows remain owned history, excluded from trusted cache. |
| Membership consistency | MEDIUM. App entitlements used raw plan while editorial RLS required active/unexpired membership. | Shared app effective-plan calculation; SQL quota/alert functions use matching active/unexpired rules. Inactive, past_due, canceled and expired paid plans receive Free access. |
| Concurrent alert limits | MEDIUM. Count-then-insert trigger had no per-user serialization. | Transaction advisory lock in the existing trigger, with current effective-plan cap. Unexpected stronger transaction isolation fails closed. |
| Development allowance bypass | HIGH if exposed in hosting. An app flag alone could bypass accounting. | Development process only, no Vercel/Netlify or isolated deployment, explicit matching Dev reference, and a separate owner-only database policy defaulting OFF. Production builds ignore the request. |
| Excessive/default privileges | Defense-in-depth risk. Broad creator defaults and implicit PUBLIC EXECUTE can reintroduce privileges on later objects. | Explicit per-object ACLs, retired/helper RPC revocations, table TRUNCATE/REFERENCES/TRIGGER/MAINTAIN removal, postgres/public-scoped creator defaults tightened. Managed/global defaults deliberately untouched. |

## Implemented architecture and failure policy

The original authenticated Research path obtains its user from `requireUser()`. It calls the new server-only security store using a private `SUPABASE_SERVICE_ROLE_KEY`; no browser-supplied user ID or user-scoped fallback authorizes a paid request. Missing service configuration, unavailable RPCs or rejected reservations prevent paid dispatch. Tradex quantitative forecasts remain independent.

The same per-user transaction lock covers OpenAI and Anthropic across symbols and UTC monthly ledgers. READ COMMITTED is required; a higher isolation transaction is rejected rather than trusting a stale snapshot after waiting on the lock. Membership expiry uses current clock time after lock acquisition. A downgrade is checked again before dispatch. Existing current-month usage initializes the ledger without resetting an allowance.

| State/event | Budget behavior |
|---|---|
| Trusted cache hit | Return validated, same-user/provider/snapshot/configured-model cache; no reservation charge or provider call. |
| Reserve | Atomically hold one allowance; lease lasts 90 seconds. Duplicate request identity reuses its state; a conflicting identity is rejected. |
| Start | Exactly one reserved-to-started transition can succeed. Dispatch only follows that success; started lease lasts three minutes. |
| Successful completion | Validate provider receipt, provider/snapshot/payload bounds and generation time; persist trusted forecast and receipt/hash linkage, move held to consumed once. TTL is exactly 45 minutes from completion. |
| Confirmed provider rejection or known pre-dispatch failure | Release reservation once. Examples include credentials rejected and rate-limit/insufficient-credit rejection. |
| Unused reservation expires | Release once; expired request IDs cannot resurrect. A new request ID can reserve again. |
| Timeout, uncertain dispatch, unusable provider output, completion uncertainty or started expiry | Conservatively consume one slot, once. The provider may already have incurred cost; user-facing text explains this. A process crash after start can consume one slot even if actual delivery cannot be proven. This documented policy prevents unlimited retries by inducing ambiguous failures. |
| Duplicate completion/failure | No additional charge/refund. Completed retries must match the original provider receipt and canonical payload hash. |

Reservation reconciliation is lazy on subsequent reserve/start/complete/fail/budget RPCs; no cron or external worker was activated. Expired rows remain auditable. No balance can become negative; terminal states cannot refund or consume twice. Provider SDK automatic retries remain disabled for OpenAI; application retries cannot bypass the database admission boundary.

Unchanged monthly external allowances: Free 2, Plus 10, Pro 40, Elite 100. Unchanged alert caps: 5 / 20 / 100 / 250. No subscription price changed. Limits are shared across configured external providers; Tradex itself does not consume the external budget.

## Additive migration and principal files

- `supabase/migrations/202610280001_ai_security_hardening.sql` — only new required migration; one transaction, five-second lock timeout and 60-second statement timeout. Adds three RLS tables, four provenance columns, worker/helper functions, explicit ACL changes and replacement alert-limit function. No user, membership, payment, notification or trading seed operations; no table drop/reset or history repair.
- `lib/forecasts/secure-generation.ts`, `security-store.ts`, `security-config.ts` — trusted orchestration, database RPC adapter and deployment guards.
- `lib/forecasts/user-experience.ts`, `provider-core.ts`, `types.ts` — integrate both providers, retain actual provider receipt server-side, classify failures and strip dispatch metadata from client props.
- `lib/membership/effective-plan.ts`, `server.ts`, `types.ts` — effective access separated from the stored billing plan.
- `.env.example`, `package.json` — blank private configuration placeholders and `test:security` command. Root `.env.local` was not edited.
- `scripts/test-ai-security.mjs`, `tests/security-postgres.mjs`, `tests/ai-security.test.ts` — native concurrency, failure and application-orchestration tests.
- `scripts/ai-security-verifier.mjs`, `docs/TRADEX_AI_HARDENING_VERIFY.sql` — generated metadata-only post-migration verifier. Registered in the existing read-only Dev tooling and its safety tests.
- `tests/market-adapter.test.ts` — harness-only Windows temporary-cache cleanup fix; adapter assertions remain active. Locked test fixtures stay in ignored local storage.

All five original migration fingerprints and previous M1-P1/M1-P2/M2-P1 correction fingerprints remain unchanged. Existing completed integration work was preserved; the broader dirty tree predates this hardening batch.

## Executed verification

| Check | Executed result |
|---|---|
| Complete application regression suite | PASS, 125/125. Includes 11 new pure security/orchestration tests. |
| Native PostgreSQL concurrency/security suite | PASS, 26 groups, PostgreSQL 17.10, genuine independent TCP sessions on loopback only. No Supabase connection and no paid provider calls. |
| Database tooling safety/stage tests | PASS, 8/8. |
| Generated read-only hardening verifier | PASS, 12/12 summary checks against the native database; read-only transaction confirmed. |
| Production route checks | PASS, 30 public/protected/unknown checks plus three development-only preview routes returning 404. Authentication was intentionally absent. |
| ESLint / TypeScript | PASS. Additional hardening scripts and database harness lint also passed. |
| Production build | PASS, Next.js 16.4.3, provider/service credentials blank and provider egress blocked. No deployment. |
| npm audit --omit=dev | PASS, zero reported vulnerabilities. |
| Secret/bundle scan | PASS: 324 Git-visible files and 24 production client chunks at scan time; zero exact configured private-secret matches and no private provider/admin/service variable names in client chunks. `.env.local` and tooling evidence ignored. |
| Git safety | `git diff --check` PASS; zero staged files; HEAD/branch unchanged. No commit/push. |

Native scenarios actually exercised:

- Free allowance two: three simultaneous requests admit exactly two; a 64-request burst across both external providers also admits exactly two.
- Plus/Pro/Elite bursts stop at 10/40/100; inactive/expired memberships stop at two; downgrade-before-start and expiry while waiting on a held lock use current access.
- Duplicate request/reservation/start/completion, identity mismatch, failure/refund, unused expiry, started expiry/ambiguous charge, no late resurrection, no double refund/consumption.
- Real application orchestration with the native database invokes at most two mock provider calls for three concurrent requests. No provider HTTP request occurs in these tests.
- Untrusted authenticated/anonymous sessions cannot write reservations/usage/forecast cache, invoke legacy RPCs or call privileged worker RPCs.
- Malformed/null/wrong-provider payloads, altered duplicate completion, excessive cache lifetime and legacy cache are rejected as trusted results.
- Concurrent alerts enforce Free five and Plus twenty, including expired-plan handling.
- Existing populated user/membership/holding/usage/history records survive migration; profile triggers, UUID admin access, draft/published Daily Calls and private support conversations still work under authenticated role sessions.
- Active Plus sees published premium editorial content; Free/past_due/canceled/expired Plus do not. Drafts remain hidden. App and SQL effective-plan values match.
- Production/hosted process guards reject unlimited mode; separate owner policy is required locally and is OFF at test completion.

Native PostgreSQL 17.10 is the same major as Dev's previously verified 17.11. It emulates Supabase Auth helper/role contracts rather than exercising hosted GoTrue/PostgREST. Actual Dev post-migration catalog/ACL verification now passes; see TRADEX_AI_HARDENING_DEV_RESULTS.md. Real browser/model acceptance remains pending and is not inferred from isolated tests.

## Outstanding risks and operational requirements

1. DEV MIGRATION COMPLETE: The approved hardening is installed and verified on Dev. Authenticated runtime/provider acceptance and trusted server configuration are the remaining gates. Keep paid generation disabled until separately approved. Production was not accessed or changed.
2. The new server-only service key has broad Supabase service authority. Configure privately only after review; never expose it to browser code/logs. No private value was fetched, printed or added to `.env.local` in this phase. A missing key safely disables external generation.
3. Ambiguous dispatches intentionally consume allowance. Operator review for disputed charges requires a separately approved, auditable correction; automatic unconditional refunds would reopen the paid-cost bypass.
4. Historic client-writable forecast rows remain untrusted owned history. They cannot satisfy cache admission, but historic analytics/history labeling may require a separate presentation review. No old record was deleted.
5. Managed `supabase_admin` defaults and global implicit PUBLIC function EXECUTE are untouched. Current application function PUBLIC execution is denied, but every future migration must explicitly review/revoke function ACLs; a schema-scoped default revoke cannot cancel global implicit EXECUTE.
6. Trusted provenance establishes server/provider-response linkage, not an independent cryptographic attestation from the model vendor. A compromised service credential/owner remains outside ordinary-user RLS protection.
7. Quota ledgers/reservations are retained for audit. No retention cleanup, paid-model call or real email verification was tested/activated. The current dev test inbox decision still leaves public signup email delivery unverified.
8. Pending/untracked Supabase CLI `.temp` metadata and private `.tools` artifacts must be excluded from any future release. Nothing was staged here. No release is authorized.

No new exploit was observed in the exercised hardened local contracts. This is not a claim of a complete independent security audit.

## Next steps

The approved Dev-only operation is complete; do not rerun it. Actual results are in `TRADEX_AI_HARDENING_DEV_RESULTS.md`; the original safeguards remain in `TRADEX_AI_HARDENING_DEV_APPLY_PLAN.md`. After separate configuration/runtime authorization, resume only interrupted acceptance scenarios using retained Dev accounts/fixtures. No Production, GitHub, Vercel or VPS change is included.


## Approved AI security hardening applied — October 29, 2026

The previously prepared M6 was explicitly approved, applied ONCE and verified on TradeX Dev xukxyovhsfwpqpzlhsml only. Version 202610280001; SHA256 83d0bbcda88691536a85c3afa6ceb2edd275b71fcd6764add05866c5ad8024c1. Official CLI db push from an isolated six-source workdir recorded the sixth official history version. The five previous migrations/source hashes remain unchanged; no repair or replay. Applied UTC 2026-10-29T05:37:53.915Z; verified UTC 2026-10-29T05:40:18.354Z.

Actual Dev hardening verifier 12/12 PASS. Full native-contract catalog match: 23/23 RLS tables, 23 policies, 36 functions, 50 indexes, 13 triggers. All 21 existing data fingerprints/fixture counts unchanged. Membership/runtime-boundary invariants 7/7; compatible transaction defaults 3/3; history isolation 16/16. No unexpected role/default/ACL drift beyond the reviewed scope. No runtime fixture writes, users/admins, paid calls, notifications/payments/trading, Production, GitHub, Vercel or VPS operation. Runtime testing remains NOT AUTHORIZED by this migration scope.

This entry supersedes the earlier LOCAL-ONLY / NOT APPLIED preparation status for M6. Full evidence, limitations and next approval: TRADEX_AI_HARDENING_DEV_RESULTS.md.


Final official CLI migration list: all six local/remote versions match; none pending. An auxiliary display-only assertion initially assumed two appearances of each version, but the CLI also renders these 12-digit versions in its time field. Read-only row-aware inspection passed; the authoritative history query and 12/12 database verification had already passed. This was a local harness-format issue, not a database mismatch; no retry of the migration, history repair, privilege repair or additional database write occurred. Final local secret/client scan and git diff check also passed; nothing staged.
