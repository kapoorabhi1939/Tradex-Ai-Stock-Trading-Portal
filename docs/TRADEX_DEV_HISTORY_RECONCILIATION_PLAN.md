# TradeX Dev — history reconciliation (APPROVED / VERIFIED COMPLETE)

Prepared and completed October 28, 2026 (Asia/Calcutta). Target ONLY: xukxyovhsfwpqpzlhsml.

**Completion:** official CLI repair executed once after explicit approval; exactly 202609100001/tradex_mvp and 202609160001/tradex_v2 are recorded. M1 7/7; M2 12/12; no application drift; metadata client isolation passed. The following scope/sequence is the original reviewed plan retained for provenance; prior NOT APPROVED/absent-history wording is historical. Migrations 3–5 remain separately gated.

## Verified starting point

Original migrations 202609100001 and 202609160001 were manually applied by the owner. M1-P1 was separately owner-applied. Explicitly approved M1-P2 and M2-P1 are now applied and verified automatically. Expanded M1 passes 7/7, corrected M2 passes 12/12, no unwanted effective table grants or helper EXECUTE findings remain. No CLI migration-history table exists. Migrations 3–5 are unapplied.

## Proposed separately authorized write scope

Record ONLY original versions 202609100001 and 202609160001 as applied using official Supabase CLI 2.122.0. Do not execute their SQL again. Permit initialization of the normal supabase_migrations history schema/table if required by that CLI operation, plus only necessary official CLI temporary database-login infrastructure. Do not change network bans/settings or permanent application role memberships/grants. If the CLI requires an additional unapproved infrastructure/security operation, stop and report before proceeding. No user/admin provisioning, application records, transactions, remaining migrations or Production operations are included.

The proposed command is not an executable authorization:

```powershell
.\node_modules\.bin\supabase.cmd migration repair --linked --project-ref xukxyovhsfwpqpzlhsml --status applied 202609100001 202609160001
```

## Execution and verification sequence after approval

1. Independently reverify authenticated project identity and private local target isolation; hash-check the original migration files against TRADEX_DEV_PENDING_APPROVALS.json. Recheck both current verifiers and read-only history/catalog state; stop on drift/conflicts.
2. If the history state is still absent/empty, run only the above explicit Dev-targeted repair. Never run db push, reset, Migration 1/2 SQL or blanket repair. If any outcome is uncertain, inspect read-only state before considering a retry.
3. Read back history: require exactly the two intended original versions, both recorded once, and no versions for migrations 3–5 or fabricated patch versions. Inspect history metadata without dumping SQL bodies or private values.
4. Compare application catalog/permissions/aggregate counts to the immediately preceding snapshot: no application/schema/security drift is allowed. Rerun M1/M2 and effective privilege verifiers. Record exact command, hashes, history rows and timestamps locally, with a concise report.
5. Keep M1-P1, M1-P2 and M2-P1 in the manual/automation journal with their exact immutable SQL fingerprints and receipts. Do not invent CLI versions without real migration artifacts. The original versions alone do not encode these separately applied corrections.
6. Before a complete fresh replay or Production migration workflow, prepare a separately reviewed idempotent forward hardening migration to reproduce all three corrections. Its version/order, source and any Dev execution require explicit approval and tests; it is not included in this history-only request or silently added to migrations 3–5.
7. Request a separate Dev-only approval for migrations 3–5 after history is verified; apply and verify one at a time only under that later authorization.

No database password/token is requested in chat. Existing authenticated CLI access is preferred. If a private database credential is required, request secure local entry; if direct IPv6 is unavailable, evaluate the actual Dev session-pooler endpoint without billing/network changes.

## Limits

No Production connection, migrations 3–5, source migration rewrite, user creation, admin assignment, payment/notification enablement, Git commit/push, deployment or VPS changes. All history actions remain NOT APPROVED and NOT EXECUTED until the user approves this precise scope.

## Completion receipt

Execution and verification are recorded in TRADEX_DEV_MANUAL_MIGRATION_LOG.md and TRADEX_DEV_AUTOMATION_STATUS.md. This approval has been consumed; do not run repair again. Original SQL was not rerun, and no patch versions were invented. The next unapproved batch proposal is TRADEX_DEV_MIGRATIONS_3_5_EXECUTION_PLAN.md.
