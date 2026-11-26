# TradeX Dev — authenticated automation and verified database status

Date: October 28, 2026 (Asia/Calcutta).

**Current status: schema setup for all five migrations remains complete. Separately approved real Dev runtime QA provisioned three .test accounts and verified major UI/persistence/RLS workflows, then STOPPED on HIGH AI quota-admission exposure. No paid calls or security fixes applied; see TRADEX_DEV_RUNTIME_ACCEPTANCE_20261028.md. Earlier empty/pending/runtime-not-authorized entries below are historical.**
Target pinned in code: **xukxyovhsfwpqpzlhsml**.

## Connection and one-time setup completed

Installed official Supabase CLI **2.122.0** and Node PostgreSQL driver **pg 8.23.1**, pinned as development dependencies. The user completed official CLI browser authentication. No password, token or connection URL was requested in chat or copied into application environment files/reports by this tooling. CLI credential storage remains managed locally by the official CLI (native credential storage, with its documented local-file fallback), outside repository source. Do not copy its contents into chat/source.

Automated SQL uses `supabase db query --linked --project-ref xukxyovhsfwpqpzlhsml --file <approved-file> --output-format json` through the official CLI's HTTPS Management API. It does NOT depend on a global implicit project link and does not require a database password for these reads. The authenticated project inventory independently returned **TradeX Dev**, the exact approved reference and ACTIVE_HEALTHY. The database returned **PostgreSQL 17.11**, role postgres and transaction_read_only=on. Local configured URL matches Dev and differs from the locally preserved Production reference; no Production database was connected to.

The pg driver is installed for a later explicitly configured TCP connection if required; no TCP connection string/password is currently needed. If a later operation cannot use the authenticated Management API and IPv6 direct connectivity fails, use the project's actual Session Pooler endpoint on port 5432 from the Dev Connect panel, never a guessed region host. Credentials must be entered privately/local only; no billing/IP/network change is needed merely to obtain IPv4 session-pooler access. No such fallback or additional credential entry was needed for current diagnostics.

## Read-only commands now available

- `npm run dev:db:identify`: validate local pinned target, authenticated project identity and read-only SQL connection.
- `npm run dev:db:verify`: run M1/M2 catalog verification, remaining privilege diagnostics and application catalog/history existence checks; print concise status and save private local receipts under `.tools/tradex-dev-db/`.
- `npm run dev:db:test`: test the target and SQL safety guards without remote access.

The wrapper uses only a fixed allowlist of diagnostic files, requires READ ONLY / ROLLBACK, and rejects top-level writes, transaction escapes, repair or migration commands. It does not expose a write subcommand. An overall blocked/failed result exits nonzero; independent read-only diagnostics still finish to explain the failure. No raw CLI stderr, auth headers, access token, database password, user records or connection strings are logged. `.tools/` is ignored by Git and Vercel uploads.

## Initial read-only Dev verification — before October 28 corrections

| Check | Result |
|---|---|
| Project identity and read-only connection | PASS — exact Dev reference, TradeX Dev, PostgreSQL 17.11 |
| Migration 1 structural/RLS/policy/index/trigger/function checks | PASS |
| Migration 1 expanded least privilege | FAIL — authenticated still has MAINTAIN on all six original tables |
| Migration 2 initial verifier | 11/12 — only pg_constraint NOT NULL expectations failed |
| Corrected Migration 2 verifier | PASS 12/12 on actual Dev |
| Separate M1-P1 post-correction diagnostics | COMPLETED automatically; prior TRUNCATE/REFERENCES/TRIGGER and column REFERENCES absent; six MAINTAIN sources found |
| Client roles | anon/authenticated are not superusers and do not bypass RLS |
| PUBLIC/helper function ACL review | REVIEW — two trigger helpers have PUBLIC/anon/authenticated EXECUTE; internal admin guard has authenticated EXECUTE |
| Existing schema | 13 application tables, all RLS-enabled; 11 policies; 16 app functions; 30 indexes including PK/UNIQUE indexes |
| Migration history | No supabase_migrations.schema_migrations table |
| Migrations 3–5 | NOT applied: seven corresponding tables absent |
| Remote writes performed by this automation | ZERO |

**Verifier fix, not database repair:** the old M2 expectation was generated from local PGlite PostgreSQL 18.3 and included 45 named table NOT NULL rows in pg_constraint. PostgreSQL 17 represents table nullability in pg_attribute.attnotnull instead. The corrected verifier keeps every column/nullability check, removes only the PG18-specific named constraint expectations, and verifies the other 38 constraints unchanged. No live constraint was created, removed or modified. The generator was updated to exclude type n so it will not reintroduce the defect.

**MAINTAIN coverage:** PostgreSQL 17 supports this additional table privilege. Earlier M1/M2 matrices omitted it, so the owner's historical 7/7 result was accurate for that narrower verifier. The expanded matrices now check MAINTAIN. M1-P1's recorded source remains unchanged; it did not revoke MAINTAIN. This is an actual remaining grant, not a reason to modify table structure. Current sources show direct authenticated MAINTAIN on all six M1 tables, consistent with the existing broad creator default ACLs.

The helper functions are tradex_enforce_alert_limit(), tradex_seed_user() and tradex_require_admin(). The first two return trigger and are not normal callable data RPCs; the last explicitly guards admin authorization. These facts limit the finding's impact, but unnecessary client EXECUTE should still be removed before Production. The 12 intended authenticated RPCs retain their guarded access contract and have no anonymous/PUBLIC EXECUTE in the actual Dev verifier.

## Original proposals — historical; A/B now executed, C still requires approval

Machine-readable scope and exact source fingerprints: **docs/TRADEX_DEV_PENDING_APPROVALS.json**.

A. **M1-P2:** docs/TRADEX_DEV_PROPOSED_M1_P2_MAINTAIN.sql revokes only authenticated MAINTAIN on the six M1 tables. No DML, RLS, schema/default ACL, role membership or other project's change. Effective-right guard aborts if another source still grants it.

B. **M2-P1:** docs/TRADEX_DEV_PROPOSED_M2_P1_HELPER_ACL.sql revokes EXECUTE from PUBLIC/anon/authenticated on only the three internal helpers. Intended normal authenticated RPC permissions and database-owner nested/trigger execution are preserved. Effective-right guard aborts on residual inherited rights.

Both scripts were tested only in an ephemeral local PostgreSQL: M1 became 7/7, M2 remained 12/12, helper findings cleared, an existing trigger and the definer owner's nested admin-guard call still worked, and no Auth user was created. They were NOT run on Dev. Do not copy/paste them manually; approved automation will execute a precisely reviewed scope after authorization.

C. **History reconciliation, separate write approval:** after corrections verify cleanly and original hashes match, use the official CLI's explicit Dev-targeted repair to mark ONLY 202609100001 and 202609160001 applied. Do not rerun either migration. This may initialize the CLI history schema/table. Any temporary CLI database-login role/infrastructure effect must also be included in the approved scope before invoking the CLI; no user/admin assignment is implied. A fresh read-only history check is required just before the operation. No repair/list command that might initialize history/login roles was executed in this read-only phase.

M1-P1 remains a separately recorded manual ACL correction with its unchanged hash, not a fabricated CLI migration version. Maintain that receipt alongside applied versions. For reproducible future clean installs, prepare a separately reviewed forward/idempotent hardening migration that incorporates the ACL corrections; do not silently alter Migration 1 or 2. That new migration/version and its execution must be explicitly approved and accounted for before any complete replay/Production rollout. It is not silently added to the user's original 3–5 batch.

## Later remaining-migration batch (not approved or executed)

Once current security corrections and history reconciliation are approved and verified, request explicit approval for the exact 3,4,5 source hashes. Use a Dev-pinned CLI workspace/stage that exposes only one pending migration at a time; verify that stage before adding the next. Never run an unfiltered db push against an empty or unverified history. Stop on a real failure; first investigate verifier/catalog-version differences rather than altering working tables. Keep any additional hardening migration as a separately listed scope, not an undisclosed fourth item.

## Production blockers unchanged

Forecast-cache provenance/trusted writes; atomic AI budget reservation before paid calls; alert-limit concurrency; consistent active/canceled/past_due/expired entitlements; a mandatory development-only boundary for unlimited mode. No such business logic or database function has been modified in this setup. Payments, live login notifications and trading remain disabled; there are no new users/admin assignments.

## Local validation

Target/SQL safety tests: 4/4 passed, including Production/host-spoof/credential-URL rejection, COMMIT escape, write CTEs, READ WRITE and privilege statements. Main tooling typecheck and targeted lint/audit results are recorded at completion. Original five migration fingerprints and M1-P1 were preserved. No commit/push, Vercel deployment/configuration, VPS or Production database action occurred.

Primary references: official Supabase CLI getting-started documentation; CLI 2.122.0 local command help for db query/migration repair; Supabase connection guide (session pooler); PostgreSQL 17/18 pg_constraint catalogs and PostgreSQL 17 GRANT documentation.

## Completion validation

- Dev-only connection and all actual read-only reports completed; overall verification is **BLOCKED** and intentionally exits nonzero because of the real MAINTAIN grant and helper ACL review findings.
- Tool safety tests: **4/4 PASS**.
- Proposed correction SQL local tests: **PASS**; no actual Dev writes.
- TypeScript: **PASS**.
- Targeted ESLint for tooling/safety tests: **PASS**.
- npm audit --omit=dev: **0 vulnerabilities**.
- git diff --check: **PASS**; no staged files.
- All five migration source hashes and the already-applied M1-P1 source hash are unchanged. Private receipts are Git-ignored. The read-only probe/catalog SQL is under scripts/dev-db-sql/ so a future checkout does not rely on ignored generated SQL files.

References:
- [Official Supabase CLI setup](https://supabase.com/docs/guides/local-development/cli/getting-started)
- [Supabase database connections and session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [PostgreSQL 17 pg_constraint](https://www.postgresql.org/docs/17/catalog-pg-constraint.html)
- [PostgreSQL 18 pg_constraint](https://www.postgresql.org/docs/18/catalog-pg-constraint.html)
- [PostgreSQL 17 table privileges, including MAINTAIN](https://www.postgresql.org/docs/17/sql-grant.html)

## Approved execution outcome — October 28, 2026 (Asia/Calcutta)

Only M1-P2 and M2-P1 were approved and executed, sequentially, against xukxyovhsfwpqpzlhsml. Exact fingerprints matched the locally tested immutable SQL, and authenticated project identity was rechecked before each transaction. Each transaction returned success and passed all relevant read-only scripts before proceeding. M1 7/7; M2 12/12; no unwanted effective table grant sources; no helper EXECUTE review findings. Twelve intended authenticated RPCs retain their guarded contract, with no anonymous/PUBLIC access. All six required M1 CRUD privilege matrices remain intact (triggered_alerts intentionally permits only SELECT/INSERT).

Catalog comparisons matched exactly the intended six MAINTAIN revocations and three helper ACL restrictions. Existing RLS policies, trigger definitions/enabled states, function source/settings/ownership, table availability, indexes, role flags, default ACLs and aggregate user/membership/transaction counts are unchanged. Thirteen RLS-enabled tables, eleven policies, sixteen functions and thirty indexes remain. No CLI migration history exists; migrations 3–5 remain absent.

Local runtime verification reran the actual seed/alert helper bodies via existing triggers after the revocations in embedded PostgreSQL; seed writes reached synthetic profile/membership tables, the alert trigger accepted five rows and rejected the sixth, owner nested admin checks executed and denied unauthorized access, and direct authenticated helper calls were denied. No Auth users table, users or admin assignments were created. Dev runtime CRUD/signup were not invoked; only catalog/permission read-only verification was authorized after the two ACL transactions.

Ignored receipts: .tools/tradex-dev-db/M1-P2-execution.json, M2-P1-execution.json, each stage-before/after reports and local-helper-runtime.json. Latest canonical verification reports are updated from the final stage. Original five migration files and M1-P1 remain unchanged. No database reset, history repair, application writes, commit/push/deploy, Production or VPS action occurred. Payments and live notifications remain disabled. Source default ACL hardening and the previously listed application security blockers are future separately reviewed work, not silently included in this approval.

Next approval scope: docs/TRADEX_DEV_HISTORY_RECONCILIATION_PLAN.md. Do not run an untargeted migration push.

## History reconciliation outcome — October 28, 2026 (Asia/Calcutta)

Official CLI migration repair ran once, explicitly against xukxyovhsfwpqpzlhsml, for ONLY 202609100001 and 202609160001 with status applied. Original migration SQL was not rerun; no application object was recreated. Fresh identity, all source fingerprints and complete pre-operation corrected schema/security reports passed. Remote history now contains exactly version/name pairs 202609100001/tradex_mvp and 202609160001/tradex_v2. Migrations 3–5 remain unrecorded/pending and their seven tables remain absent.

After reconciliation, expanded M1 is 7/7 and M2 is 12/12. Effective privilege diagnostics and helper review are empty. Application catalog and detailed verifier reports match the immediate before-state exactly, except history existence. Existing user/admin/membership/transaction aggregate counts are unchanged. Additional read-only metadata checks confirm anon/authenticated cannot create history-schema objects or effectively access the tracking table (16 checks). No runtime app RPC/signup/notification operation was invoked.

The manual log and approval manifest contain execution/verification timestamps and source hashes. Latest canonical receipts are updated from the post-history read-only results. Ignored private history receipts retain the before/after snapshots and official CLI operation outcome. No credentials or raw CLI connection/debug output are published. Original migrations and all three patch SQL fingerprints remain unchanged. Local target/SQL safety tests passed 4/4; targeted ESLint and git diff --check passed. No expensive app regression suite was repeated for diagnostic/documentation-only edits.

Migrations 3–5 execution/verification plan is prepared in TRADEX_DEV_MIGRATIONS_3_5_EXECUTION_PLAN.md; it is NOT APPROVED and nothing from that batch was applied. Stage-specific verifier/executor implementation and local validation are planned before any future approved remote migration. M3 deliberately replaces the admin predicate, requiring a distinct post-M3 expectation rather than weakening current source checks. Existing security corrections remain separately journaled; a fresh-install hardening migration remains separate reviewed work. Previously listed application-level Production blockers are unchanged. Production, GitHub, Vercel and VPS are untouched; no users/admins/payments/live notification delivery or deployments were enabled.

## Final approved Dev schema setup — October 28, 2026 (Asia/Calcutta)

Migrations 3, 4 and 5 each applied once through the official CLI using isolated exact-source workdirs, explicit Dev target and exactly-one-pending-migration dry-run, with vault/seed/role-file updates excluded. Every stage passed exact locally modeled metadata/security expectations and full read-only checks before the next proceeded. Final official history contains exactly all five original versions. No originals or patch SQL were rewritten; no extra migration or history version was invented.

Final verified inventory: 20/20 tables have RLS; 22 policies; 26 functions; 44 indexes; 13 triggers. Full columns/nullability/defaults, non-NOT-NULL constraints, indexes, exact policy expressions, trigger state/definition, function source/settings/ownership and client/service/PUBLIC/inherited table/column/function access match the original source plus approved ACL patches. The post-M3 M2 verifier changes exactly the expected tradex_is_admin body hash; all other original expectations remain. M1 7/7; M2 12/12; prior effective privilege/helper checks remain clear.

No new PUBLIC/anonymous/client EXECUTE leakage or client MAINTAIN/REFERENCES/TRIGGER/TRUNCATE grants were introduced. The previously existing PUBLIC EXECUTE on timestamp trigger helper tradex_touch_updated_at remains unchanged and is a low-priority ACL review (trigger-returning, not an ordinary data RPC); all newly introduced internal helpers are denied to clients. Broad creator default grants remain intentionally unchanged, with explicit revocations on new tables/functions; fresh-replay hardening needs a separately reviewed forward migration. Previously documented forecast-provenance, quota/alert concurrency, entitlement consistency and development-unlimited-mode risks remain Production blockers.

All application/Auth counts remain zero. Admin transition, Daily Calls/editorial/support ownership/entitlement policies and notification service permissions are verified at catalog/source level; positive authenticated user/admin CRUD is NOT claimed. Local actual guards were exercised without user fixtures; no Dev runtime acceptance began. Notifications were never invoked/sent, and payment/trading activation remains absent. Production DB, original Vercel site, GitHub and VPS were untouched.

Evidence: ignored .tools/tradex-dev-db/M3-execution.json, M4-execution.json, M5-execution.json; per-stage before/after inventory/legacy/security/history receipts; stage-local-validation.json, cli-local-atomicity.json and batch-final-metadata-security.json. Final canonical reports and manual log are updated. Source tooling: scripts/dev-db-stages.mjs and stage-specific read-only inventory files; tests/dev-db-stages.test.mjs. Local safety tests 8/8 and targeted ESLint/diff checks passed. No app code/dependency change or expensive app test/build rerun was required.

See TRADEX_DEV_MIGRATIONS_3_5_RESULTS.md for the final report. Setup approval is complete; no further remote writes or runtime account provisioning are authorized.

## Real Dev runtime QA — October 28, 2026 (Asia/Calcutta)

The user separately authorized dedicated test accounts, one UUID admin role and isolated application fixtures. Exactly three .test Auth accounts were provisioned without email delivery; real password sessions, profile/membership/user-role triggers and real Next.js member/admin logins passed. Actual UI profile/portfolio/alerts/support writes persisted; published Calls/editorial/recommendations and Free versus Plus premium visibility passed. Actual member/anonymous REST isolation and admin/self-elevation RPC denial passed. No mock auth service or isolated demo was used.

Runtime halted on HIGH AI_BUDGET_ADMISSION_NOT_ATOMIC: three authenticated concurrent generation claims accepted for a Free account with allowance two and zero usage; no budget reserved before the provider boundary. Source confirms allowance read -> claim -> paid call -> recording, without atomic global reservation. Actual paid overrun was NOT attempted. No further runtime probes or DB writes ran after the finding; owned QA server was stopped. Local evidence/source/report work only followed.

Accounts/test fixtures are retained, not cleaned up. Existing empty-database verifiers now intentionally see nonzero users/content and a test Plus plan; do not treat this as migration corruption, reset data or rerun applied SQL. No schema/ACL/security repair was applied. No Production/Vercel/GitHub/VPS/payment/trading/TradeX notification action occurred. New reports: TRADEX_DEV_RUNTIME_ACCEPTANCE_20261028.md and TRADEX_PRODUCTION_READINESS_PLAN.md. Ignored private evidence is under .tools/runtime-dev-20261028/.


## Local AI security hardening prepared — NOT APPLIED

Prepared additive version 202610280001 (ai_security_hardening), SHA256 83d0bbcda88691536a85c3afa6ceb2edd275b71fcd6764add05866c5ad8024c1. This is NOT an applied migration entry. Remote history remains the previously verified five versions; no remote read/write or CLI migration/history command was executed during this local hardening phase. Existing runtime fixtures were not changed.

Local PostgreSQL 17.10: all five original migrations plus the additive hardening passed against populated synthetic fixtures; 26 security/concurrency groups and the new read-only metadata verifier (12/12 checks) passed. Application regression 125/125; tooling tests 8/8; production route checks 33/33; lint, TypeScript, production build and diff check passed. Production dependency audit reports zero vulnerabilities. Secret/client-bundle scan found no configured private credentials or private variable names in client chunks. No real provider calls occurred.

The original five migration and prior correction fingerprints are unchanged. Local source fixes are implemented, but the remote quota/cache security findings remain unremediated until the separate scoped Dev migration is approved and verified. Payments, live notifications, trading and unlimited policy remain disabled. Production, GitHub, Vercel and VPS were untouched. No commit/push/deploy or root secret-file edit.

Review TRADEX_AI_SECURITY_HARDENING_REPORT.md and TRADEX_AI_HARDENING_DEV_APPLY_PLAN.md. Stop before any remote write. Fresh actual target/history/catalog checks and hardening-aware verification are mandatory under the next approval; old verifier fingerprints must not be used to restore retired unsafe RPC privileges.


## Approved AI security hardening applied — October 29, 2026

The previously prepared M6 was explicitly approved, applied ONCE and verified on TradeX Dev xukxyovhsfwpqpzlhsml only. Version 202610280001; SHA256 83d0bbcda88691536a85c3afa6ceb2edd275b71fcd6764add05866c5ad8024c1. Official CLI db push from an isolated six-source workdir recorded the sixth official history version. The five previous migrations/source hashes remain unchanged; no repair or replay. Applied UTC 2026-10-29T05:37:53.915Z; verified UTC 2026-10-29T05:40:18.354Z.

Actual Dev hardening verifier 12/12 PASS. Full native-contract catalog match: 23/23 RLS tables, 23 policies, 36 functions, 50 indexes, 13 triggers. All 21 existing data fingerprints/fixture counts unchanged. Membership/runtime-boundary invariants 7/7; compatible transaction defaults 3/3; history isolation 16/16. No unexpected role/default/ACL drift beyond the reviewed scope. No runtime fixture writes, users/admins, paid calls, notifications/payments/trading, Production, GitHub, Vercel or VPS operation. Runtime testing remains NOT AUTHORIZED by this migration scope.

This entry supersedes the earlier LOCAL-ONLY / NOT APPLIED preparation status for M6. Full evidence, limitations and next approval: TRADEX_AI_HARDENING_DEV_RESULTS.md.


Final official CLI migration list: all six local/remote versions match; none pending. An auxiliary display-only assertion initially assumed two appearances of each version, but the CLI also renders these 12-digit versions in its time field. Read-only row-aware inspection passed; the authoritative history query and 12/12 database verification had already passed. This was a local harness-format issue, not a database mismatch; no retry of the migration, history repair, privilege repair or additional database write occurred. Final local secret/client scan and git diff check also passed; nothing staged.
