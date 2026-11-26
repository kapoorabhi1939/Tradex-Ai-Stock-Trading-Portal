# Migration 1 authenticated-privilege correction — Dev only

Target: **xukxyovhsfwpqpzlhsml (TradeX Dev)**. Migration 1 is already applied. Do not rerun it. Migration 2 remains gated.

## Finding and attribution

The user reports all structural/RLS checks passed and only least privilege failed. The original migration grants SELECT/INSERT/UPDATE/DELETE, not TRUNCATE/REFERENCES/TRIGGER. PostgreSQL GRANT adds rights rather than replacing earlier/default grants. Because Migration 1 did not revoke all authenticated privileges before granting DML, broad default ACLs can survive. This exact failure was reproduced locally using default table grants.

Supabase default grants are therefore a supported explanation, but the effective-permission report alone cannot prove historical origin. An owner could also have made direct grants; PUBLIC, inherited roles and column grants must be inspected. The diagnostics expose current creator default ACLs (both GLOBAL and public-scoped) and actual grant sources. They do not read user data or credentials.

TRUNCATE is not protected by row-level filtering, so it should not be left on the client role. This is not a claim that PostgREST provides a public TRUNCATE endpoint.

## Manual procedure

1. Verify the SQL Editor dashboard address contains `/project/xukxyovhsfwpqpzlhsml/` and the selected project is TradeX Dev. SQL current_database() commonly returns postgres for both projects, so it cannot prove the project identity.
2. Run the complete **TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql** file in a new query, using its READ ONLY transaction/ROLLBACK wrapper. Save the JSON output. Inspect `unwanted_effective_grant_sources`, `authenticated_reachable_roles`, `column_acl` and `current_table_creator_default_acls`. Values in current defaults explain what a newly created table would receive today; they are not a historical audit trail.
3. Run the complete **TRADEX_DEV_M1_PRIVILEGE_CORRECTION.sql** in a separate new query named `TradeX Dev - M1-P1 authenticated privileges`. It contains BEGIN, one explicit REVOKE on exactly six tables, an effective-privilege guard and COMMIT. No partial selection. It changes neither data nor required DML grants, RLS policies, constraints, triggers, default privileges or service_role grants.
4. Expect a successful transaction / Success. No rows returned. If any error occurs (including the guard), STOP and return it. The transaction must not be marked applied successfully; do not remove the guard, add CASCADE or broaden revocation to make it succeed. Confirm rollback; if the editor leaves a failed transaction open, ROLLBACK it before running another read-only query. No remediation of PUBLIC/other roles is included automatically.
5. After successful correction, rerun the complete original **TRADEX_DEV_MIGRATION_1_VERIFY.sql**. Expect transaction_read_only=on and all seven summary checks true. Required authenticated privileges remain CRUD on the first five tables; SELECT/INSERT only on triggered_alerts. Anonymous table access stays denied.
6. Rerun **TRADEX_DEV_M1_PRIVILEGE_DIAGNOSTICS.sql**. All six effective rows must show authenticated_truncate=false, authenticated_references=false, authenticated_trigger=false and authenticated_any_column_references=false; unwanted_effective_grant_sources must be empty. Check the authenticated role is not an owner/superuser/BYPASSRLS or unexpectedly privileged inherited role. Such a finding needs separate review, not an automatic role change.
7. Return the SQL Editor execution result, verification summary, diagnostic results and actual execution time/timezone if available. We will record M1-P1 separately and mark Migration 1 verified only after review. Do not begin Migration 2 until this is resolved and you confirm proceeding.

## Minimal change performed by M1-P1

REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE
public.profiles, public.watchlists, public.watchlist_items,
public.portfolio_holdings, public.alert_rules, public.triggered_alerts
FROM authenticated;

Use the complete correction FILE, not just this explanatory excerpt: the file provides transaction limits and the atomic effective-privilege guard. A direct role REVOKE is not a denial rule: PUBLIC or inherited grants can still confer the privilege. PostgreSQL may also revoke matching direct column REFERENCES; SELECT/INSERT/UPDATE/DELETE column grants are not targeted. The guard checks for any remaining effective column REFERENCES.

## Prevention in migrations 2–5 (review only; none started or edited)

| Migration | Current ACL behavior | Preparation required before its future application |
|---|---|---|
| 2 | REVOKE ALL from anon/authenticated on all seven new tables, then grants SELECT on four. This already removes direct authenticated default extras, but PUBLIC is not included. | Inspect PUBLIC/inherited sources and prepare a separately reviewed, table-scoped companion hardening step if necessary; retain the previously released migration's fingerprint. Verify effective permissions before advancing. |
| 3 | REVOKE ALL from PUBLIC/anon/authenticated on both new tables; grants own-role SELECT and Daily Calls CRUD under RLS. | Confirm the exact effective matrix, not only the explicit grants. |
| 4 | REVOKE ALL from PUBLIC/anon/authenticated on both outbox tables; service_role access only. | Verify no direct or inherited client rights; keep delivery disabled. The guarded admin history RPC comes in migration 5. |
| 5 | REVOKE ALL from PUBLIC/anon/authenticated on all three new tables; editorial CRUD is admin-RLS-gated, support table access SELECT only with authorized write RPCs. | Verify publication/premium/ownership policies and effective grants separately. |

No global ALTER DEFAULT PRIVILEGES change is proposed now: it can affect unrelated future objects and is scoped to the actual creating role, not automatically to all creators. Schema-specific default revokes cannot cancel a global default grant; inspect both scopes. Default changes also do not fix existing tables. The safer scoped pattern for future TradeX work is an explicit table ACL reset followed by an allowlist, plus effective-permission verification. Existing role inheritance still needs review if it confers rights after that reset.

No migration file, role membership, global setting or other project's grants were changed. Keep the separately recorded correction during any later CLI-history reconciliation; never run an untargeted CLI push or infer that SQL Editor populated Supabase CLI history.
