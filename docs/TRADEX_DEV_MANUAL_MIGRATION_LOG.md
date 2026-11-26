# TradeX Dev — manual SQL Editor migration log

Target: **xukxyovhsfwpqpzlhsml — TradeX Dev ONLY**.
Last updated: October 28, 2026 (Asia/Calcutta).
Historical application method: owner manually ran Migrations 1, 2 and M1-P1 in the SQL Editor. Current verification is automated through the authenticated official CLI, pinned to Dev. Future database writes still require scoped approval.
This local log is an application journal, **not Supabase CLI migration history**.
The explicitly approved setup is COMPLETE: official history now records all five original migrations; staged CLI application of Migrations 3–5 is verified. No further DB writes, runtime users/admin assignments, database reset or reapplication are authorized by this completed batch.

## Owner-reported preflight

The owner confirmed the read-only preflight passed: PostgreSQL 17.11; required Auth functions/roles; no conflicts for the 20 planned tables, function signatures or index names; no existing application objects; no migration-history schema/table. This is recorded as **owner-confirmed**, not a claim that Codex ran owner SQL remotely.
The local URL was rechecked against the approved Dev reference. Earlier private read-only Vercel comparison confirmed that this reference differs from Production.

## Sequential application status

| Order | Migration | Status | Applied time | Verification | Method |
|---|---|---|---|---|---|
| 1 | 202609100001_tradex_mvp.sql | Applied; expanded verification PASS after M1-P2 | Original execution time not provided | Automated 7/7, October 28, 2026 | SQL Editor application; automated correction and read-only verification |
| M1-P1 | Separate Migration 1 privilege correction | Applied, owner-confirmed; original revoked rights verified absent | Actual execution time not provided | Automated diagnostics PASS; MAINTAIN separately corrected by M1-P2 | SQL Editor application; automated read-only verification |
| 2 | 202609160001_tradex_v2.sql | Applied; corrected verifier PASS after M2-P1 | Original execution time not provided | Automated 12/12; helper ACL review empty, October 28, 2026 | SQL Editor application; automated correction and read-only verification |
| M1-P2 | Separate six-table MAINTAIN correction | Applied and VERIFIED_PASS | October 28, 2026; UTC receipt below | M1 7/7; M2 12/12; only expected ACL changes | Explicitly approved automated CLI SQL transaction |
| M2-P1 | Separate three-helper EXECUTE correction | Applied and VERIFIED_PASS | October 28, 2026; UTC receipt below | M1 7/7; M2 12/12; zero helper findings | Explicitly approved automated CLI SQL transaction |
| HISTORY-1-2 | Record only original M1/M2 as already applied | VERIFIED_PASS; exactly two remote history versions | October 28, 2026; UTC receipt below | No application changes; M1 7/7; M2 12/12 | Official CLI migration repair |
| 3 | 202610070001_admin_roles_daily_calls.sql | Applied and VERIFIED_PASS | October 28, 2026; precise UTC receipt below | Exact stage catalog/ACL/RLS/RPC/trigger/history PASS | Official CLI, isolated stage; one pending file |
| 4 | 202610200001_login_notification_outbox.sql | Applied and VERIFIED_PASS | October 28, 2026; precise UTC receipt below | Exact stage catalog/ACL/RLS/RPC/trigger/history PASS | Official CLI, isolated stage; one pending file |
| 5 | 202610270001_editorial_support.sql | Applied and VERIFIED_PASS | October 28, 2026; precise UTC receipt below | Exact stage catalog/ACL/RLS/RPC/trigger/history PASS | Official CLI, isolated stage; one pending file |

The manual owner-confirmation workflow is historical. Subsequent explicitly approved operations are recorded from automatic receipts. Approval of history reconciliation does not authorize application of migrations 3–5. If application succeeds but verification has issues, record **applied; verification blocked** and investigate without blindly rerunning or moving to the next file.

## Source fingerprints

SHA256 of the exact repository files at preparation:

| Migration | SHA256 |
|---|---|
| 202609100001_tradex_mvp.sql | FBA2FDF495F414492B61F1139686025D14785D1FCA8C4B1312AFEA8EB1074FDC |
| 202609160001_tradex_v2.sql | 42D0287B2034771AA067F522AD6F5B9B2C46E467AA4A9426F441CDC168B3D8D6 |
| 202610070001_admin_roles_daily_calls.sql | 07CCE3E57AE5B61376440EE255BD8C27E3D0267723015E740603AA5783FAA4AA |
| 202610200001_login_notification_outbox.sql | B93CE1B1756D24B34B13C806476C9952B8D0F2F46707504274391B2E907CBA6D |
| 202610270001_editorial_support.sql | 664DDE8B54DF1932E6B971CC0F83822AA4FC5963A93EE75BD2C6D3205E098E85 |

Do not edit previously applied files silently. Future additive hardening migrations must be separately reviewed/authorized and logged. SQL Editor execution does not automatically insert Supabase CLI history records. Before any future CLI workflow, explicitly reconcile this log, SQL Editor confirmations and actual catalog with CLI history; never issue an untargeted migration push.

## Safety boundaries

No Production database, Vercel deployment/configuration, GitHub or VPS operation is part of this work. No real payments, notification delivery, trading integration, test-user creation or admin assignment is authorized at this stage. No credentials or user records belong in this log.

## Initial Migration 1 findings and correction preparation (historical)

Owner confirmation received October 27, 2026 (Asia/Calcutta): Migration 1 was manually applied successfully to xukxyovhsfwpqpzlhsml. The owner ran the complete read-only verifier: six tables/RLS, seven policies, constraints, indexes, triggers and timestamp function passed; least_privilege_checks_pass failed because authenticated has TRUNCATE, REFERENCES and TRIGGER on all six tables. The actual execution timestamp was not supplied. Do not infer that the migration rolled back: it is applied; permission verification is blocked.

Prepared correction: docs/TRADEX_DEV_M1_PRIVILEGE_CORRECTION.sql, identifier M1-P1, separate from the immutable Migration 1 file. No repair has been applied by Codex, and owner execution is not yet confirmed. It revokes only the three unnecessary authenticated privileges on the six named tables and aborts its transaction if effective rights remain through PUBLIC, inherited roles, ownership or column REFERENCES. It uses no CASCADE and makes no global/default ACL or role-membership change.

Diagnostics: docs/TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql, read-only before and after. Verification: rerun the unchanged docs/TRADEX_DEV_MIGRATION_1_VERIFY.sql after the correction; do NOT rerun Migration 1 itself. Expected results are all seven summary checks true, no unwanted effective sources and no authenticated table/column REFERENCES or TRUNCATE/TRIGGER privileges. A failure keeps Migration 2 gated; any broader grant-source repair needs separate review/approval.

Source analysis: Migration 1 explicitly grants DML, not these extra rights, but does not clear existing authenticated defaults first. A local reproduction with broad default table ACLs produced the same 6/7 failure; the correction restored 7/7 without changing required DML, policies, schema, service_role grants or default ACLs. Current ACLs and current creator defaults identify possible sources, but cannot prove historical grant origin without an audit trail.

Local-only test evidence: default-grant reproduction, direct correction, unchanged DML/RLS/schema, retained service_role/default privileges, zero Auth users; PUBLIC/inherited-table/inherited-column grants were detected and caused atomic rollback; direct column REFERENCES was cleared by the table-level revocation. No remote SQL, Production change or Migration 2 execution occurred.
Correction M1-P1 SHA256: `DC25FFBE9C00F49283197AB403A60FA74B2463FB624483BED127570469DD23A8`. Record this fingerprint, the owner execution time and Dev verification results when provided. This remains outside automatic Supabase CLI history.

## Owner follow-up — Migration 1 7/7; Migration 2 preparation

Owner confirmation received October 27, 2026 (Asia/Calcutta): Migration 1 now passes all seven catalog verification checks in TradeX Dev; tables/RLS, policies, indexes, triggers, constraints, timestamp function and least-privilege checks passed. Record Migration 1 as applied and M1-P1 as the successful owner-confirmed correction. Neither exact execution timestamp was supplied. No remote execution by Codex is claimed.

The owner has NOT explicitly confirmed running the separate post-correction docs/TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql or provided its result. Its status remains unconfirmed; do not infer completion from the 7/7 verifier. Before running Migration 2, complete these diagnostics: no effective unwanted grant sources; no authenticated table/column REFERENCES, TRUNCATE or TRIGGER on all six tables; no owner/superuser/BYPASSRLS or unexpected inherited access for the client role. Current default ACLs may remain broad because M1-P1 intentionally changed only existing table privileges.

Migration 2 is prepared ONLY under this request; it has NOT been applied. Original fingerprint remains 42D0287B2034771AA067F522AD6F5B9B2C46E467AA4A9426F441CDC168B3D8D6. See docs/TRADEX_DEV_MIGRATION_2_INSTRUCTIONS.md, docs/TRADEX_DEV_MIGRATION_2_PRECHECK.sql and docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql. The precheck and 12-check catalog verifier were validated locally against an empty ephemeral PostgreSQL (no Auth users created). The verifier detected a deliberately introduced PUBLIC TRUNCATE grant. M1-P1 remained intact and the M1 verifier still passed 7/7 after local Migration 2 testing. These are not Dev execution results.

Known function ACL review: Migration 2 does not explicitly revoke client/default EXECUTE on its two trigger helpers, and an authenticated default grant may survive on the internal tradex_require_admin guard. The verifier reports these separately in helper_execute_review. Trigger-returning helpers are not ordinary callable RPCs, and the internal guard enforces admin authorization; nevertheless default client helper EXECUTE needs explicit production hardening review. A green catalog summary does not clear previously identified forecast provenance, quota concurrency, membership consistency or local unlimited-mode issues.

No users, admin rows, financial transactions, notification configuration, remote database changes, deployments, GitHub operations or VPS operations were performed. Migrations 3–5 remain unstarted. Continue the manual log and do not use an untargeted CLI push.


## Authenticated automation handover — October 27, 2026

The owner ended the manual SQL copy/paste workflow and confirmed Migration 2 was already manually applied (initial 11/12 result). Official Supabase CLI 2.122.0 and pg 8.23.1 are installed locally. The user completed CLI browser authentication. Automatic read-only SQL verified the exact project xukxyovhsfwpqpzlhsml, name TradeX Dev, PostgreSQL 17.11 and transaction_read_only=on. Production was not connected to.

The M2 verifier incorrectly expected 45 PG18 named NOT NULL catalog rows on PG17. It now uses the existing pg_attribute nullability checks and 38 other constraint expectations; actual Dev passes 12/12 with no database changes. Expanded privilege checks include MAINTAIN and find it on authenticated for all six M1 tables, yielding 6/7 on the strengthened M1 verifier. Prior M1-P1 revocations remain effective. Separate diagnostics are now actually completed, not pending. Three internal helper client/PUBLIC EXECUTE leftovers were also identified.

Current schema: 13 RLS-enabled app tables, 11 policies, 16 app functions, 30 indexes including implicit indexes. No CLI history table; no 3–5 tables. Proposed M1-P2, M2-P1 and a separate history-repair scope are listed in TRADEX_DEV_PENDING_APPROVALS.json and TRADEX_DEV_AUTOMATION_STATUS.md. All remain NOT APPROVED and NOT EXECUTED. Migrations 1/2 must never be blindly rerun; M1-P1 remains separately journaled. No fake CLI history version was invented.

No Dev database write, new user, admin assignment, Production action, push, deployment or VPS operation was performed by this automation. Read-only receipts are under ignored .tools/tradex-dev-db/. Do not ask the owner to copy SQL/JSON manually again for available automated diagnostics.

## Approved Dev-only security corrections — October 28, 2026 (Asia/Calcutta)

This entry supersedes the earlier pending-correction/zero-write statuses. Explicit owner approval covered only M1-P2 and M2-P1. Independent authenticated identity and exact SHA256 checks passed before each transaction. Both original prepared SQL files are unchanged. CLI explicitly targeted xukxyovhsfwpqpzlhsml; each script retained BEGIN/COMMIT, lock/statement timeouts and effective-permission guards.

M1-P2: 025c1a98fae8431f4ae25d0e11d02f7f5f8dce8389a97561f8a8606bc8bb777d; execution 2026-10-27T18:36:09.083Z to 2026-10-27T18:36:14.626Z; verified 2026-10-27T18:36:37.641Z (UTC).

M2-P1: 302acd9fb63bf75246dc99d38507fda5680de5c6347fd09dbc3e20b086a44c4c; execution 2026-10-27T18:37:02.559Z to 2026-10-27T18:37:08.023Z; verified 2026-10-27T18:37:31.186Z (UTC).

After EACH correction, all four read-only verifiers ran: expanded M1 7/7, M2 12/12, separate effective/inherited/PUBLIC privilege diagnostics and full application catalog. After M1-P2, the three expected helper findings remained; after M2-P1, none remained. Required DML matrices, RLS policies, triggers, function bodies/settings/ownership, intended RPC contracts, indexes, constraints, creator defaults, role flags and existing aggregate counts matched the pre-execution baseline. Full catalog differences were exactly the approved ACL revocations. No unexpected changes.

Dev runtime user CRUD and signup were not invoked: no test users, accounts/admin assignments or application data writes were authorized. Existing trigger definitions/enabled state and intended RPC access were verified on Dev. Actual seed and alert helper trigger execution, alert limit enforcement, nested admin guard execution/denial and direct-helper denial were exercised separately in isolated embedded PostgreSQL using synthetic ordinary tables, with no Auth users table or admin entries. This is local runtime evidence, not authenticated Dev acceptance testing.

Exactly two approved ACL correction transactions were executed. Migrations 1/2 were not rerun. History remains absent and unrepaired. Migrations 3–5 remain unapplied. No Production, GitHub, Vercel or VPS changes; payments/live notification delivery remain disabled. Next step is separately approved history reconciliation; see TRADEX_DEV_HISTORY_RECONCILIATION_PLAN.md.

## Official migration-history reconciliation — October 28, 2026 (Asia/Calcutta)

This entry supersedes earlier absent-history/unapproved-history statuses. Explicit user approval authorized recording ONLY original versions 202609100001 and 202609160001 as already applied, with necessary official CLI metadata initialization. Dev identity, immutable migration/correction hashes, absent history and actual corrected application state were verified first. The official CLI migration repair command explicitly targeted xukxyovhsfwpqpzlhsml and completed once; neither original migration SQL was executed again.

Receipt: execution 2026-10-27T18:47:34.373Z to 2026-10-27T18:47:48.524Z; verification 2026-10-27T18:48:33.713Z (UTC; October 28 locally). Remote rows: 202609100001 / tradex_mvp; 202609160001 / tradex_v2. No other history versions.

All four post-operation read-only diagnostic scripts passed. M1 7/7; M2 12/12; zero unwanted effective privilege sources; zero helper ACL findings. Full pre/post application catalog, role flags, creator defaults, function source/settings/ownership/access, RLS/policies, indexes/constraints, triggers and aggregate user/membership/transaction counts were unchanged. Only catalog history_exists changed from false to true. A further 16 role/privilege checks confirmed anon/authenticated cannot CREATE in the history schema or effectively access its tracking table. No source fingerprint changed.

Migrations 3–5 remain pending in actual history and their seven tables remain absent. M1-P1, M1-P2 and M2-P1 stay separately journaled with immutable hashes/receipts; no fictional patch history versions were inserted. Before a clean full replay, a separate idempotent forward hardening migration must be reviewed and approved to reproduce those ACL corrections.

Updated automation artifacts: TRADEX_DEV_PENDING_APPROVALS.json, TRADEX_DEV_AUTOMATION_STATUS.md; ignored history-before/history-after snapshots, history-versions.json, history-security.json and history-repair-execution.json. Next batch plan: TRADEX_DEV_MIGRATIONS_3_5_EXECUTION_PLAN.md, NOT APPROVED/NOT APPLIED. It requires stage-aware verification for the intentional M3 tradex_is_admin change and explicitly stops on any mismatch/security concern.

No users/admins, application records, payments, notifications, Production, GitHub, Vercel, VPS, commits, pushes or deployments were changed/created by this operation.

## Approved sequential Migrations 3–5 — October 28, 2026 (Asia/Calcutta)

Explicit user approval covered only the three original migration sources, sequential Dev application and read-only verification. Initial independent identity confirmed TradeX Dev xukxyovhsfwpqpzlhsml / PostgreSQL 17.11; official history contained only original M1/M2. All immutable SQL fingerprints matched. Auth users/admins were zero, client roles lacked public-schema CREATE/owner inheritance, and detailed Dev stage-2 inventory matched the local source-derived baseline. No unexpected destructive operation or new material privilege escalation was found.

Local embedded PostgreSQL validated stage-2/3/4/5 catalog expectations, exact ACL/RLS/function/trigger/constraint/index/column metadata, only the intended admin-predicate hash change, anonymous-actor support/admin denial and client notification denial. No Auth users/admin rows were created. Separate official CLI tests against an ephemeral loopback-only embedded server proved staged dry-run selection, successful history recording and rollback/no-history-entry on intentional failure. The first local protocol-adapter attempt failed before any remote operation; the test adapter was corrected and the tests passed. This was not a Dev migration failure.

Each remote stage used a fresh isolated ignored workdir, exact-byte copies of only original migrations through that stage, explicit Dev project reference, --skip-vault, no seed/custom roles/config, one-pending-file dry-run, bounded execution environment and original transaction wrappers. Each stage passed its complete read-only verification before the next began. No unfiltered root push, blanket repair, migration rewrite or unapproved correction was used.

- M3: SHA256 07cce3e57ae5b61376440ee255bd8c27e3d0267723015e740603aa5783faa4aa; execution started 2026-10-27T19:09:00.433Z; applied 2026-10-27T19:09:21.561Z; verified 2026-10-27T19:10:11.046Z (UTC). 15/15 tables/RLS; 16 policies; 18 functions; 33 indexes; 10 triggers.
- M4: SHA256 b93ce1b1756d24b34b13c806476c9952b8d0f2f46707504274391b2e907cba6d; execution started 2026-10-27T19:11:44.577Z; applied 2026-10-27T19:12:03.397Z; verified 2026-10-27T19:12:54.110Z (UTC). 17/17 tables/RLS; 16 policies; 21 functions; 37 indexes; 10 triggers.
- M5: SHA256 664dde8b54df1932e6b971cc0f83822aa4fc5963a93ee75bd2c6d3205e098e85; execution started 2026-10-27T19:14:28.114Z; applied 2026-10-27T19:14:53.748Z; verified 2026-10-27T19:15:41.403Z (UTC). 20/20 tables/RLS; 22 policies; 26 functions; 44 indexes; 13 triggers.

Final official history has exactly 202609100001/tradex_mvp, 202609160001/tradex_v2, 202610070001/admin_roles_daily_calls, 202610200001/login_notification_outbox and 202610270001/editorial_support. Final complete stage-5 inventory: 20 tables, all RLS-enabled; 22 policies; 26 functions; 44 indexes; 13 triggers. All columns/defaults/nullability, non-PG18-NOT-NULL constraints, exact policy expressions, function bodies/settings/owners, table/column/PUBLIC/inherited ACLs match tested source expectations. Expanded M1 7/7 and post-M3 M2 12/12. Previous ACL corrections/default ACLs and client/service role flags are preserved; no unexpected difference.

The intended authenticated/admin RPC contracts and service-only notification permissions are verified. Auth/users/admin-role/membership/transaction/call/editorial/support/notification tables all remain empty. No notifications were enqueued, claimed, delivered or activated. No users/admins were provisioned; no payments/trades were activated. History metadata remains inaccessible to client roles; authenticated/service schema USAGE remains available. No Production DB, original Vercel site, GitHub, VPS, commit/push/deployment or environment configuration changed.

Stage results, review limitations and outstanding Production risks: TRADEX_DEV_MIGRATIONS_3_5_RESULTS.md. Source-specific stage-2..5 diagnostics and the separate post-M3 M2 verifier are now available. Batch inventory verifiers intentionally assume this initial empty setup; separately approved runtime QA requires appropriate account-aware assertions later, not a structural repair for nonzero fixture counts.

## Separately approved real runtime fixtures / security stop — October 28, 2026 (Asia/Calcutta)

No migration/history change. The user authorized three dedicated .test accounts, one UUID-based test admin application role and labeled sample records in xukxyovhsfwpqpzlhsml. All five history versions were independently verified before account setup. Real Auth Admin provisioning used confirmation without email; signup triggers created profiles, Free memberships and ordinary roles. The dedicated test admin UUID was promoted through user_roles only; no PostgreSQL role GRANT or obsolete email-based admin seeding was used. Admin UI later upgraded the second member to Plus, without a financial transaction.

Real Next.js UI/persistence and actual authenticated/anonymous RLS acceptance evidence is in TRADEX_DEV_RUNTIME_ACCEPTANCE_20261028.md. Tests stopped on a HIGH monthly-budget admission exposure; no paid provider request/billing overrun was attempted. Remaining runtime tests and cleanup did not run. Test accounts/data remain retained; the three generation claims have two-minute logical expiry but were not deleted. Old empty-state catalog checks are not suitable as runtime fixture invariants. Original five migration sources/history and earlier schema/ACL correction fingerprints remain unchanged; no new migration or security repair was applied. Production, Vercel, GitHub and VPS remain untouched.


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
