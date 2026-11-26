# Migration 2 — manual Dev preparation and verification

Approved development project: **xukxyovhsfwpqpzlhsml — TradeX Dev**.
Status: **Prepared only, NOT applied. Complete the remaining M1-P1 diagnostics before running it.**

## Remaining Migration 1 verification

The owner confirms all seven Migration 1 catalog checks now pass and the M1-P1 privilege correction succeeded. The separate post-correction diagnostics have NOT been confirmed. Run the entire docs/TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql read-only file in the same Dev project's SQL Editor before proceeding.

Expected: unwanted_effective_grant_sources=[]; all six authenticated_truncate/authenticated_references/authenticated_trigger/authenticated_any_column_references values false; required DML unchanged. Inspect authenticated_reachable_roles for unexpected inheritance, ownership, superuser or BYPASSRLS. Current creator default ACLs can remain broad: M1-P1 did not change defaults. Return these metadata results or explicit confirmation before treating that remaining check as completed. Do not rerun Migration 1 or M1-P1 merely because this separate report is pending.

## Exact source and transaction

File: `C:\Users\epicg\Documents\Github\Tradex-Ai-Stock-Trading-Portal\supabase\migrations\202609160001_tradex_v2.sql`
SHA256: `42D0287B2034771AA067F522AD6F5B9B2C46E467AA4A9426F441CDC168B3D8D6`.
The released migration file is unchanged. It begins with BEGIN and ends with COMMIT; use the complete file, not individual selected blocks. PL/pgSQL function BEGIN/END blocks are part of function definitions. No schema reset, DROP/TRUNCATE, payment, external API or messaging call is performed by this file.

Requires the six Migration 1 tables, public.tradex_touch_updated_at(), managed auth.users/auth.uid()/auth.jwt(), PL/pgSQL, UUID generation and API roles. It is compatible with the reported PostgreSQL 17.11. It must precede the UUID-role/Daily Calls migration.

## Objects and data effects

- Seven tables: memberships, membership_transactions, ai_forecasts, ai_generation_claims, ai_usage, tradex_admins, membership_audit_log.
- Fifteen SECURITY DEFINER functions, each with an explicit empty search_path. Objects inside their bodies are schema-qualified or built-ins.
- Five explicit indexes and four authenticated own-user SELECT policies. RLS is enabled on all seven tables; the other three tables intentionally have no direct member policy/grant.
- Three triggers: memberships_updated, alert_membership_limit on the EXISTING Migration 1 alert_rules table, and tradex_user_created on managed auth.users.
- One top-level backfill: existing Dev Auth users receive missing Free/active membership rows. It does NOT create Auth users or financial transactions. An unexpected nonzero existing-Auth-user count requires review before application. It backfills memberships, not profiles for pre-existing users; signup/profile initialization applies to future signups, while the existing sign-in helper handles missing profiles later.
- Future signup initializes profile and Free membership; no signup should be performed until all setup and separate test-user approval are complete.
- No admin is seeded automatically. Ignore the old comment about seeding a legacy allowlist email at this stage: do not insert into tradex_admins or assign roles. Migration 3 later switches authorization to UUID-based user_roles. No test users/admin assignment are approved now.

## Permission and RLS review

Migration 2 explicitly REVOKEs ALL table privileges from anon and authenticated on its seven NEW tables. It then grants only SELECT on memberships, membership_transactions, ai_forecasts and ai_usage; each is owner-filtered by auth.uid(). Claims, legacy admin allowlist and audit rows are exposed only through authorized routines/owner operations. There are no authenticated direct INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER rights intended on any of the seven new tables.

This avoids Migration 1's surviving direct authenticated default grants. PUBLIC and inherited role grants can still confer rights, because the table revoke omits PUBLIC. The verifier checks effective table AND column privileges, including anonymous access. Any mismatch means stop and prepare a separately reviewed table-scoped correction; do not alter global defaults or silently rewrite the released migration.

M1-P1 revoked rights on six already-existing tables. New-table default grants in Migration 2 do not undo that correction. Migration 2 does not regrant those table rights, change role memberships or replace Migration 1 policies; it adds the legitimate alert-limit trigger. Re-run the original M1 verifier afterwards to confirm all seven checks still pass.

Security-definer RPC categories:
- Current-user functions derive identity through auth.uid(): Free membership initialization, generation claims/release, forecast recording. Forecast recording also checks monthly usage, but the known provenance/concurrency/expiry weaknesses remain production blockers.
- Admin readers and membership administration use tradex_require_admin(), which calls the legacy database allowlist predicate at this stage. With no seeded legacy admin entries, no account becomes admin from this migration. Admin membership changes would be audited if invoked later; they are not invoked during setup.
- Twelve authenticated RPCs should have no anonymous or PUBLIC EXECUTE rights. The read-only verifier checks those contracts without calling any RPC.
- The two trigger helpers (tradex_seed_user, tradex_enforce_alert_limit) are not included in the final explicit function REVOKE list and may retain PUBLIC/anon/authenticated EXECUTE from defaults. They return trigger and cannot be called as ordinary SQL RPC functions. The internal tradex_require_admin helper is revoked from PUBLIC/anon, but an authenticated default EXECUTE grant may survive. Its admin guard still denies nonadmins. These leftovers are reported as helper_execute_review, not silently counted as hardened least privilege. Plan a separately approved additive helper-ACL hardening before Production release; no such change is applied here.

Do not interpret matching source hashes/settings or green catalog checks as proof of runtime cross-user RLS, safe provider provenance, atomic quotas or Production readiness. Those require separately approved testing and hardening.

## Exact manual execution sequence (not executed by Codex)

1. Finish the remaining M1-P1 diagnostics above. Confirm the owner-reported 7/7 M1 result remains current.
2. Open the Supabase SQL Editor for TradeX Dev and verify `/project/xukxyovhsfwpqpzlhsml/` in the dashboard URL. Database name postgres is not an identity guard. Use the owner/postgres editor role.
3. Run the complete **docs/TRADEX_DEV_MIGRATION_2_PRECHECK.sql** in a new query. It is READ ONLY and returns one JSON result. Require the M1 checks true, prerequisites present/version compatible, and all new table/function/index/trigger exists fields false. CLI history remains absent after manual M1 execution; that absence does not mean M1 is unapplied. Investigate unexpected history or Auth-user counts before proceeding.
4. Review this preparation. Only when the prerequisite diagnostics/precheck are satisfactory and you choose to run Migration 2, create a new query named `TradeX Dev - 02 V2 migration`. Paste the ENTIRE unchanged migration file, including BEGIN/COMMIT, without any other migration, seed script or helper call. Run without a partial selection.
5. Expect Success. No rows returned / equivalent successful transaction status. On any error, STOP, preserve the error/result and inspect transaction/catalog status. Do not rerun blindly, add IF NOT EXISTS, delete objects or continue to Migration 3.
6. Record the actual SQL Editor execution time/timezone and saved query name for the manual log. SQL Editor does not populate CLI migration history automatically.

## Read-only verification after successful application

In a separate query, run the entire **docs/TRADEX_DEV_MIGRATION_2_VERIFY.sql**. It is a READ ONLY transaction ending in ROLLBACK and produces one JSON result. It reads catalogs plus aggregate Auth/membership/transaction/admin counts; it never returns user rows/emails, bodies or credentials and invokes no application function.

Expected: transaction_read_only=on; all **12 summary** checks true; table_privilege_mismatches=[]; column_privilege_mismatches=[]; unexpected_policies=[]. Source fingerprints/settings cover all 15 functions. Inspect helper_execute_review separately; source-preserved default helper EXECUTE rights are a known hardening follow-up, not proof that external admin/data-access protection failed. Initial counts expect no transactions, no legacy admins and only Free/active memberships covering existing Auth users. Do not manufacture rows to satisfy them.

Then rerun **docs/TRADEX_DEV_MIGRATION_1_VERIFY.sql**, expecting 7/7 again. A body fingerprint mismatch may be SQL Editor formatting or a code change; stop and compare rather than auto-repairing. The M2 verifier is for THIS stage: Migration 3 intentionally changes tradex_is_admin(), so its original M2 fingerprint is not expected to keep matching after the next migration.

Return the execution message, M2 JSON/summary and helper metadata, M1 summary and execution time if known. The log remains prepared/not applied until owner confirmation, and Migration 3 remains gated until this review succeeds and you confirm proceeding.

## Local preparation validation and unchanged boundaries

A fresh ephemeral local PostgreSQL instance (no Supabase connection, zero Auth users) executed M1, M1-P1 and M2 solely to validate these artifacts. The M2 precheck and all 12 verification checks passed. Broad default table/function grants were simulated; the three helper EXECUTE review entries were reported. An introduced PUBLIC TRUNCATE grant was detected. M1 stayed 7/7 after M2. No actual TradeX Dev execution result is claimed.

Production, Vercel projects/configuration, GitHub, VPS, root .env.local and all five migration files are unchanged. Payments, trading and login-notification delivery remain disabled. No test user, admin assignment, transaction or provider request was performed. No untargeted CLI push or history repair is permitted.
