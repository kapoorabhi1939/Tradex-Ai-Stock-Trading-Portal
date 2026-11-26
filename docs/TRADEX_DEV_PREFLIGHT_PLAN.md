# TradeX Dev — final read-only preflight

Approved project reference: **xukxyovhsfwpqpzlhsml**.
Status: **Awaiting owner SQL Editor results; migration application is NOT cleared yet.**

## Verified without database writes

The repository-root local Supabase URL resolves to the approved project reference and differs from the original Vercel Production project URL, compared privately through read-only Vercel configuration access. The Production deployment remains dpl_1rCC3rGwCk8xzjHfo7CdwfvB6izy, READY. No environment values were displayed or changed.

No owner database connection, Supabase management credential, owner-capable connector, psql or Supabase CLI is available in the current environment. A publishable key is not an owner credential. Therefore this audit cannot certify the live Dev PostgreSQL version, catalog or migration history yet. Earlier anonymous REST checks are not a substitute for this owner-level inspection.

All five pending migration files have the same SHA256 hashes as the prior audit. Their source covers 20 application tables, 26 distinct functions, 14 explicit indexes and 22 RLS policies, plus implicit primary/unique indexes and triggers.

## Run these exact safe queries

1. Open the Supabase dashboard SQL Editor for **TradeX Dev**. Verify the dashboard address contains `/project/xukxyovhsfwpqpzlhsml/`. SQL `current_database()` is commonly `postgres` for BOTH projects; it is not proof of project identity.
2. Open **TRADEX_DEV_READ_ONLY_PREFLIGHT.sql** in this directory and run the complete file as one SQL Editor request. Keep its `BEGIN ... READ ONLY` and `ROLLBACK` wrapper. It produces one JSON SELECT result with A1–A15 sections. Inspect/export that SELECT result; no migration is run.
3. If A13 reports `history_table_exists=false`, skip script B. If it reports true, confirm `can_read_history=true` and that A14 lists a `version` column; then run **TRADEX_DEV_READ_ONLY_MIGRATION_HISTORY.sql** in the SAME Dev project. It reads only migration version identifiers, never recorded SQL statements.
4. Return only these metadata JSON results for review. No database passwords, keys, connection strings, function bodies or user records are needed.

Both scripts contain only transaction-local settings and catalog/history SELECTs. They never invoke application functions, create users, change schema/privileges or send notifications. The main script's syntax and missing-history handling were verified in a fresh ephemeral local PostgreSQL/PGlite instance, with transaction_read_only=on; no TradeX migration or remote database was used for that syntax validation. The optional history script is not claimed executed against Dev.

## Pass criteria

- A1 shows PostgreSQL 15+ and `transaction_read_only=on`; connection is the owner or an appropriately privileged role. PostgreSQL 15 is required by the base migration's UNIQUE NULLS NOT DISTINCT syntax.
- A2 confirms managed auth.users, auth.uid(), auth.jwt(), public schema, gen_random_uuid() and PL/pgSQL.
- A3 confirms anon/authenticated/service_role exist, with appropriate public schema USAGE. anon/authenticated must not have public CREATE; unexpected schema privileges need review, not automatic changes.
- A5 has no collisions for the 20 planned table names.
- A7 has no collisions for the 26 exact function signatures before a fresh installation.
- A10 has no collisions for the 14 explicit index names. Existing public relations, policies, indexes, constraints and Auth/public triggers in A4/A6/A8/A9/A11/A12 are reviewed for custom work and ownership.
- A13/A14 and, when present, B show no recorded TradeX migration version or conflicting unrelated history. A missing history table is expected for a fresh project. Existing history requires reconciliation; absence of a CLI history entry does not prove objects are absent if SQL Editor was previously used.
- Any existing application object, applied version, missing prerequisite, insufficient permission or unexpected privilege means STOP and reconcile before applying anything. Do not reset or drop objects to force the preflight to pass.

## Ordered migrations (NOT EXECUTED)

1. supabase/migrations/202609100001_tradex_mvp.sql
2. supabase/migrations/202609160001_tradex_v2.sql
3. supabase/migrations/202610070001_admin_roles_daily_calls.sql
4. supabase/migrations/202610200001_login_notification_outbox.sql
5. supabase/migrations/202610270001_editorial_support.sql

Migration 5's notification-history function also depends on migration 4's outbox tables. Its opening dependency comment omits that fact; the order above handles it correctly. No functional SQL order change is proposed. Keep existing release migrations immutable; any security hardening should be an explicitly reviewed additive migration with matching application updates, not a silent rewrite of previously applied Production migrations.

Each migration uses BEGIN/COMMIT and has no top-level DROP TABLE/SCHEMA or TRUNCATE. They are not idempotent. V2 backfills Free memberships for pre-existing Auth users; migration 3 backfills roles and intentionally replaces tradex_is_admin with the UUID-role predicate. Several FKs cascade deletion while author references can restrict deletion. Deletes/updates inside forecast/notification function bodies occur only on later invocation, not merely from defining the function. No transaction, user, role, editorial or notification example records should be seeded by a generic demo/QA script.

On a fresh project, later-created accounts get Free membership and the user role. After separately approved user creation, the owner must explicitly assign the development admin's Auth UUID in public.user_roles; an email env setting or signup metadata cannot grant admin privileges. Keep all messaging activation controls off, and payments disabled. Do not add service-role credentials for ordinary application/RLS testing.

## Production-release security work still required

1. **Forecast provenance / cache integrity.** record_ai_forecast is callable by authenticated clients and accepts caller-supplied JSON; it can update the caller's existing cache and extend expiry. Owner isolation is not proof of an authentic provider result. Restrict writes to a trusted server path, preserve user scoping, verify provenance and bound expiry. Test forged payloads/cache refreshes directly.
2. **Atomic paid-call reservations and quotas.** Monthly usage is checked and incremented separately; generation claims are per symbol/provider, not a shared monthly allowance reservation. Concurrent different symbols/providers/instances can spend API credits before persistence rejects a forecast, or race past allowance checks. Reserve allowance atomically before a paid request, release/settle reliably and test concurrency, cache-hit nonconsumption and provider failures.
3. **Effective membership consistency.** The application returns a stored paid plan for canceled/past_due/expired accounts; older AI/alert SQL checks active status but does not consistently check current_period_end. Editorial RLS does check active status and expiry. Define the intended cancellation/expiry rule and enforce one effective entitlement calculation across UI/server/SQL.
4. **Alert-limit concurrency.** The insert trigger's count-then-insert can race. Serialize per-account limit enforcement and align the definition of active versus total saved rules.
5. **Local unlimited mode boundary.** TRADEX_LOCAL_UNLIMITED_AI currently depends on an environment flag without a mandatory development-only runtime guard. Ensure it cannot bypass hosted Production allowances; keep it unset/false outside explicitly authorized local development.

These are pre-Production hardening requirements, not evidence of a cross-user RLS bypass or permission to change the original database. Notification queue indexing, retention and confirmed-delivery handling also remain operational follow-ups before messaging is activated.

## Proposed next step

Review owner metadata results first. If they pass, obtain explicit authorization to apply the five listed migrations **only to xukxyovhsfwpqpzlhsml**. Continue keeping users, additional records, payment/messaging activation, Production configuration, GitHub, Vercel deployments and VPS changes outside that approval unless separately authorized.

## Owner confirmation received — October 27, 2026

The owner reports the Dev SQL Editor preflight passed on PostgreSQL 17.11, with prerequisites present, no planned table/function/index conflicts, no existing application objects and no migration-history schema/table. This supersedes the earlier waiting status for planning purposes; it is an owner confirmation, not a claim of direct Codex database access. Sequential manual Dev migration preparation is now authorized. Track actual execution and verification in TRADEX_DEV_MANUAL_MIGRATION_LOG.md; Migration 1 is prepared, not yet confirmed applied.
