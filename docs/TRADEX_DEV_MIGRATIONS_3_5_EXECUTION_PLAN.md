# TradeX Dev — automated Migrations 3–5 batch (VERIFIED COMPLETE)

Prepared and completed October 28, 2026 (Asia/Calcutta). **APPROVED AND APPLIED; ALL STAGES VERIFIED_PASS.**

The following is the retained reviewed execution plan. Earlier future-tense/pending wording describes the original plan. See TRADEX_DEV_MIGRATIONS_3_5_RESULTS.md for actual results. This consumed approval does not authorize reapplication or runtime users/admin provisioning.
Target ONLY: **xukxyovhsfwpqpzlhsml**. No Production connection or deployment is part of this plan.

## Entry conditions

- Official CLI history contains exactly 202609100001 and 202609160001. M1/P1/P2 and M2/P1 evidence remains in the separate journal; do not rerun originals or fabricate history versions for the patches.
- Fresh authenticated project identity and local target isolation checks pass. Original migration hashes below match the immutable files. Expanded M1 is 7/7, stage-appropriate M2 is 12/12, effective privilege/helper findings are empty.
- Capture a new pre-batch snapshot of tables, column defaults/nullability, non-NOT-NULL constraints, indexes, complete RLS policy expressions, trigger definitions/enabled state, function bodies/settings/ownership/ACLs, role/schema privileges, aggregate account/membership/transaction counts and history. PG17 nullability must be checked through pg_attribute.attnotnull.
- Confirm all seven pending tables, pending trigger/function signatures and index names are absent; stop on conflicts or unexpected history/schema drift. Assert that auth user and existing admin aggregate counts remain zero. If not, stop for a revised approval because Migration 3 backfills user_roles and can preserve existing admins.
- Verify anon/authenticated cannot CREATE in public and cannot inherit function-owner privileges; verify notifications/payments/trading remain disabled without printing private configuration. No test users or admin assignments are authorized by this preparation.
- Generate and test stage-specific read-only verifiers and the exact one-stage executor locally before remote execution. They are planned here, not yet claimed executed or ready. CLI history, immutable hashes and expected object diffs must be hard gates, not just printed warnings.

## Immutable ordered scope

| Step | Source | SHA256 | Expected addition/change |
|---|---|---|---|
| 3 | supabase/migrations/202610070001_admin_roles_daily_calls.sql | 07cce3e57ae5b61376440ee255bd8c27e3d0267723015e740603aa5783faa4aa | user_roles, daily_calls; two new helpers/four triggers/five policies; replaces tradex_is_admin predicate |
| 4 | supabase/migrations/202610200001_login_notification_outbox.sql | b93ce1b1756d24b34b13c806476c9952b8d0f2f46707504274391b2e907cba6d | tradex_login_events, tradex_login_deliveries; three service-only RPCs; no client policies |
| 5 | supabase/migrations/202610270001_editorial_support.sql | 664dde8b54df1932e6b971cc0f83822aa4fc5963a93ee75bd2c6d3205e098e85 | editorial_entries, support_tickets, support_messages; five new functions/three triggers/six policies |

All three originals contain explicit BEGIN/COMMIT. Do not silently rewrite them. A reviewed execution envelope should supply bounded statement/lock timeouts. Test the official CLI's transaction and history behavior locally first; a failure must not leave an unrecognized partially applied stage. No reset/drop or automatic retry.

## Execution mechanism after separate approval

Prefer official CLI migration application with an explicitly pinned Dev reference and an isolated ignored staging work directory. The staged supabase/migrations directory contains the two already-recorded original files and only the current approved next file (then cumulatively add the next file after verification). Copy exact bytes and verify staged/source hashes. No local project metadata may point to Production; do not copy private Production configuration.

Inspect the installed CLI's supported explicit-target flags and dry-run pending list. Require the list to contain exactly the one intended next version before any write. Never run an unfiltered root db push, --include-all, migration reset or blanket history repair. Use the official mechanism to apply SQL and record its history; do not mark an unexecuted migration applied. If a different supported API mechanism is required, review its exact SQL/history atomicity and report the change in execution approach before use.

After each single stage: run all read-only checks, compare expected catalog/history diffs, save a receipt and stop unless every required check passes. If application succeeds but verification fails, record **applied; verification blocked**; do not rerun SQL or advance. Investigate verifier-version/expected-body issues before proposing DB changes. No compensating security/schema writes without separate scoped authorization.

## Stage 3 — roles and Daily Calls

Expected catalog inventory from source: 15 app tables, 16 app policies, 18 app functions (counts are planning expectations, not remote test results). Check both new tables' types/defaults/constraints/indexes/RLS and exact policy expressions. user_roles: authenticated SELECT of own role only, no client writes. daily_calls: authenticated DML with RLS; members see published rows, admins manage all; author/ID/timestamp integrity triggers present. Check no client MAINTAIN/TRUNCATE/REFERENCES/TRIGGER or inherited/column-level bypass. Both new internal helper EXECUTE grants must be absent for PUBLIC/anon/authenticated.

**Intentional existing-function change:** tradex_is_admin now uses auth.uid() and user_roles, replacing the email-based predicate. Preserve security-definer/owner/empty-search-path settings and intended RPC EXECUTE rights. The original M2 verifier explicitly applies BEFORE this change, so prepare a separate post-M3 expectation for exactly that body/signature; do not weaken all function checks or edit database functions to satisfy an obsolete verifier. All other M1/M2 expectations remain unchanged.

The migration backfills roles from existing auth.users/tradex_admins. Under the current zero-user precondition it inserts no rows and assigns no admin. Stop if the precondition changes. New signups default to user; no admin provisioning is part of this batch.

Published Daily Calls are readable by any authenticated user in this SQL. Any requirement for paid-only database enforcement must be settled before claiming that entitlement is enforced; UI gating is not RLS enforcement. Do not silently invent or change plan benefits during migration setup.

## Stage 4 — notification outbox only

Expected planning inventory: 17 app tables, 16 app policies, 21 app functions. New tables must have RLS and zero anon/authenticated table/column privileges and zero client policies. Only service_role has DML and EXECUTE on the three notification RPCs; PUBLIC/anon/authenticated EXECUTE must be absent. Validate function source/settings, advisory serialization and indexes/constraints. Search paths include pg_catalog,public: verify untrusted schema CREATE is denied and expected fully qualified references match source.

Do not invoke enqueue/claim/finish against Dev, insert events/deliveries, start workers or configure email/WhatsApp credentials. Tables/RPC creation must not be described as enabling real delivery. Assert both new tables remain empty and application aggregate counts unchanged.

## Stage 5 — editorial and support

Expected planning inventory: 20 app tables, 22 app policies, 26 app functions. Verify all three tables/indexes/constraints/RLS/policies and three triggers. Editorial read rules enforce publication and active/unexpired paid entitlement for premium content, with admin access; author identity is guarded. The identity helper must not be executable by clients.

Support tables allow authenticated SELECT through own-ticket/admin policies; direct client writes must be absent. Exactly the three support RPCs have authenticated EXECUTE, with authenticated identity/ownership/admin checks and empty search_path; no anonymous/PUBLIC EXECUTE. The redacted login-history RPC is authenticated-executable but must enforce admin authorization internally, referencing the Stage 4 tables. No ticket/content/history fixtures are inserted in Dev during this schema-only batch.

## Verification layers and stop rules

1. Local isolated PostgreSQL: replay exact original sources plus separately recorded M1-P1/M1-P2/M2-P1, test stage-specific catalog verifiers, simulated ownership/admin/publication/support policies and notification privilege boundaries. Local-only fixtures must not be sent to Dev. Record local and remote tests separately.
2. Dev catalog/security: stage-aware M1/M2 plus stage-specific column/nullability/constraints/indexes/triggers, all exact policy expressions, full table/column/function ACLs including MAINTAIN/PUBLIC/inherited rights, security-definer owner isolation and schema CREATE rights. Check both missing and unexpected objects/policies.
3. History: after each stage exactly one additional version exists; future versions remain pending. Verify CLI-recorded history without dumping SQL/user data or private configuration.
4. State preservation: existing app objects/permissions/default ACLs and aggregate users/admins/memberships/transactions unchanged except reviewed stage deltas; no user/admin/content/support/event rows created.
5. Runtime Dev signup, real normal-user/admin CRUD, ownership attacks and provider acceptance remain separately gated on test-user/admin approval after schema setup. A catalog PASS is not a claim of authenticated end-to-end acceptance.
6. Stop on source/hash/target/history mismatch, failure, uncertain outcome, unexpected grant/policy/role/network change or security concern. No automatic repairs or automatic next migration after a failed check.

## Separate work not included

A reproducible idempotent forward hardening migration for M1-P1/M1-P2/M2-P1 requires separate review/version/execution approval; original SQL files remain immutable and their patch receipts remain in the journal. The batch must preserve current corrected ACLs but does not pretend the original history rows encode these corrections. Production also retains the previously documented forecast-cache provenance, paid-call quota concurrency, alert concurrency, membership-expiry consistency and development-only unlimited-mode blockers. No payment/live-notification/trading/provider-key enablement, Production changes, commits, pushes, deployments or VPS changes are authorized.
