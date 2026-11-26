# Migration 1 — manual Dev application instructions

Target: **TradeX Dev**, reference **xukxyovhsfwpqpzlhsml**.
The owner has approved sequential manual schema setup and confirmed the read-only preflight passed on PostgreSQL 17.11.

## Source and dependencies

Run the exact existing file:
`C:\Users\epicg\Documents\Github\Tradex-Ai-Stock-Trading-Portal\supabase\migrations\202609100001_tradex_mvp.sql`

SHA256: `FBA2FDF495F414492B61F1139686025D14785D1FCA8C4B1312AFEA8EB1074FDC`.
No changes were made to the migration.

Requires managed `auth.users`, `auth.uid()`, the `authenticated` and `anon` roles, the public schema, PL/pgSQL and built-in `gen_random_uuid()`. PostgreSQL 15+ is needed for UNIQUE NULLS NOT DISTINCT; the owner-reported version 17.11 is compatible. No previous TradeX migration is required. Managed Supabase objects must not be recreated from local QA scaffold code.

The file starts with BEGIN and ends with COMMIT. Its timestamp trigger's inner BEGIN/END is a PL/pgSQL function body, not another top-level migration transaction. Run the whole file together. There are no top-level row inserts, updates, deletes, drops or truncations and no user/admin/sample seeding.

Expected objects:
- Six tables: profiles, watchlists, watchlist_items, portfolio_holdings, alert_rules, triggered_alerts.
- One SECURITY INVOKER function, tradex_touch_updated_at(), with a fixed empty search_path.
- Three before-update triggers: profiles_updated, holdings_updated, rules_updated.
- Three explicit indexes: watchlist_items_user, alert_rules_user, triggered_alerts_user_time; primary/unique constraints create additional indexes.
- RLS enabled on all six tables; seven authenticated ownership/publication-operation policies.
- No anonymous table access. Authenticated CRUD on the first five tables; SELECT/INSERT only on triggered_alerts. UPDATE/DELETE on alert history are explicitly revoked.
- Composite foreign keys enforce matching watchlist/rule ownership; alert duplication uses NULLS NOT DISTINCT. Saved tickers remain the existing 12-symbol list; global stock research is not restricted by this migration.

## Execute Migration 1 only

1. Open the Supabase dashboard project **TradeX Dev**. Verify the browser address contains `/project/xukxyovhsfwpqpzlhsml/` before opening the SQL Editor. `current_database()` is often postgres in both environments and is not a project-reference check.
2. Use the project's owner/postgres SQL Editor role. Create a new query named `TradeX Dev - 01 MVP migration`.
3. Open the source file above, select/copy its complete contents and paste them into that new query. Do not include any other migration, seed/QA script or preflight query. Ensure BEGIN near the start and COMMIT at the end are both included. Run the full query, with no partial text selection.
4. Expected successful response: `Success. No rows returned` (or the SQL Editor's equivalent successful transaction status). This migration is DDL, so no result rows are expected.
5. If ANY error occurs, stop. Do not rerun blindly, remove objects or continue to Migration 2. Return the error text with secrets excluded. The explicit transaction is intended to roll back on failure; inspect the resulting catalog before retrying.
6. If it succeeds, save the SQL Editor query/result and record the actual execution time/timezone for the local manual migration log. Do not mark verification passed merely because execution succeeded.

## Verify after the successful application

In a separate new SQL Editor query on the SAME Dev project, run all of:
`C:\Users\epicg\Documents\Github\Tradex-Ai-Stock-Trading-Portal\docs\TRADEX_DEV_MIGRATION_1_VERIFY.sql`

This is a READ ONLY transaction ending in ROLLBACK. It returns one JSON result containing:
- Six table/column/RLS and constraint-count checks.
- Seven exact ownership-policy checks and an unexpected-policy check.
- Effective anon/authenticated privilege checks, including inherited grants.
- Three explicit index definitions, three triggers, timestamp function and null-aware alert uniqueness checks.
- Full constraint definitions for metadata review; no user-row data, credentials or test users.

Expected `transaction_read_only`: `on`. All seven booleans under `summary` should be true. Review the constraint definitions and index definitions as well; catalog checks do not substitute for future cross-user behavioral RLS tests after separately approved test-user creation.

**Inherited-default privilege caution:** Migration 1 explicitly revokes all anon rights, but does not first revoke every authenticated default privilege. A Supabase project's default ACLs may therefore leave extra grants. Verification deliberately expects no authenticated TRUNCATE/REFERENCES/TRIGGER rights, and checks alert-history UPDATE/DELETE denial. If `least_privilege_checks_pass` is false, inspect the privilege rows where `granted` differs from `expected`; stop before Migration 2. Any narrow privilege-hardening SQL requires separate review/approval, not an automatic repair. The verifier was tested locally against a correct catalog and with an unwanted TRUNCATE grant; the latter was detected.

Return the execution result and metadata JSON (plus execution time if available), never passwords/keys. The journal then moves to applied/verified only after confirmation and review. Migration 2 stays gated until this verification passes and the owner confirms proceeding.

## What not to do

Do not create users, sign into the application for write-based QA, assign roles, seed sample records, configure payment/messaging providers or run subsequent migrations yet. Migration 1 does not yet create memberships, the signup-initialization trigger or UUID admin roles; those come later. Do not use any Supabase CLI push or history-repair command. Both hosted projects and the original database remain untouched.
