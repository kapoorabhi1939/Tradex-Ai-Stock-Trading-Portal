-- TRADEX DEV OWNER-LEVEL READ-ONLY PREFLIGHT (A)
-- Approved target: xukxyovhsfwpqpzlhsml
-- FIRST verify the dashboard SQL Editor URL contains /project/xukxyovhsfwpqpzlhsml/.
-- current_database() is often postgres for BOTH projects and is NOT a project identity guard.
-- No application RPCs, user-row reads, secrets, function bodies or migration SQL are executed.
-- One JSON result holds all sections. Keep the transaction protection intact.
-- A1: server/owner/version; A2: managed prerequisites; A3: role/schema grants;
-- A4: existing relations/RLS; A5: 20 table conflicts; A6: function metadata;
-- A7: 26 exact function conflicts; A8: policy metadata; A9: index metadata;
-- A10: 14 explicit index conflicts; A11: triggers; A12: constraints;
-- A13/A14: migration history existence/columns; A15: finish marker.
-- If A13 history_table_exists=true, also run script B after checking SELECT permission.

BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';
SET LOCAL search_path = pg_catalog;

WITH
a1 AS (
SELECT 'A1_server' AS section,
       current_database() AS database_name,
       current_user AS current_role,
       session_user AS session_role,
       current_setting('transaction_read_only') AS transaction_read_only,
       current_setting('server_version') AS postgres_version,
       current_setting('server_version_num')::integer >= 150000 AS postgres_15_or_newer,
       r.rolsuper AS superuser,
       r.rolbypassrls AS bypasses_rls,
       current_user = pg_get_userbyid(d.datdba) AS is_database_owner
FROM pg_roles r CROSS JOIN pg_database d
WHERE r.rolname = current_user AND d.datname = current_database()
),
a2 AS (
SELECT 'A2_prerequisites' AS section,
       to_regnamespace('public') IS NOT NULL AS public_schema_exists,
       to_regclass('auth.users') IS NOT NULL AS managed_auth_users_exists,
       to_regprocedure('auth.uid()') IS NOT NULL AS managed_auth_uid_exists,
       to_regprocedure('auth.jwt()') IS NOT NULL AS managed_auth_jwt_exists,
       to_regprocedure('pg_catalog.gen_random_uuid()') IS NOT NULL AS builtin_uuid_exists,
       EXISTS(SELECT 1 FROM pg_language WHERE lanname = 'plpgsql') AS plpgsql_exists
),
a3 AS (
SELECT 'A3_roles' AS section, expected.role_name, r.oid IS NOT NULL AS role_exists,
       r.rolbypassrls AS bypasses_rls,
       CASE WHEN r.oid IS NOT NULL AND to_regnamespace('public') IS NOT NULL
            THEN has_schema_privilege(r.oid, to_regnamespace('public'), 'USAGE') END AS public_usage,
       CASE WHEN r.oid IS NOT NULL AND to_regnamespace('public') IS NOT NULL
            THEN has_schema_privilege(r.oid, to_regnamespace('public'), 'CREATE') END AS public_create
FROM (VALUES ('anon'), ('authenticated'), ('service_role')) expected(role_name)
LEFT JOIN pg_roles r ON r.rolname = expected.role_name
ORDER BY expected.role_name
),
a4 AS (
SELECT 'A4_public_relations' AS section, c.relname, c.relkind,
       pg_get_userbyid(c.relowner) AS owner,
       c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced,
       pg_has_role(current_user, c.relowner, 'USAGE') AS caller_has_owner_privileges
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','f')
ORDER BY c.relname
),
a5 AS (
WITH expected(name) AS (VALUES
  ('ai_forecasts'),
  ('ai_generation_claims'),
  ('ai_usage'),
  ('alert_rules'),
  ('daily_calls'),
  ('editorial_entries'),
  ('membership_audit_log'),
  ('membership_transactions'),
  ('memberships'),
  ('portfolio_holdings'),
  ('profiles'),
  ('support_messages'),
  ('support_tickets'),
  ('tradex_admins'),
  ('tradex_login_deliveries'),
  ('tradex_login_events'),
  ('triggered_alerts'),
  ('user_roles'),
  ('watchlist_items'),
  ('watchlists')
)
SELECT 'A5_table_conflicts' AS section, name AS planned_table,
       to_regclass('public.' || name) IS NOT NULL AS name_already_exists
FROM expected ORDER BY name
),
a6 AS (
SELECT 'A6_public_functions' AS section, p.proname,
       pg_get_function_identity_arguments(p.oid) AS identity_arguments,
       pg_get_function_result(p.oid) AS result_type,
       pg_get_userbyid(p.proowner) AS owner, p.prosecdef AS security_definer,
       ARRAY(SELECT setting FROM unnest(p.proconfig) AS setting
             WHERE setting LIKE 'search_path=%') AS configured_search_path,
       CASE WHEN EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon')
            THEN has_function_privilege('anon', p.oid, 'EXECUTE') END AS anon_execute,
       CASE WHEN EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated')
            THEN has_function_privilege('authenticated', p.oid, 'EXECUTE') END AS authenticated_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prokind IN ('f','p')
ORDER BY p.proname, identity_arguments
),
a7 AS (
WITH expected(signature) AS (VALUES
  ('public.admin_ai_status()'),
  ('public.admin_analytics()'),
  ('public.admin_membership_transactions()'),
  ('public.admin_memberships()'),
  ('public.admin_overview()'),
  ('public.admin_set_membership(uuid,text)'),
  ('public.admin_users()'),
  ('public.claim_ai_generation(text,text)'),
  ('public.ensure_free_membership()'),
  ('public.record_ai_forecast(text,text,timestamptz,jsonb,jsonb,timestamptz)'),
  ('public.release_ai_generation(text,text)'),
  ('public.tradex_claim_login_notifications(text[])'),
  ('public.tradex_create_support_ticket(text,text,text)'),
  ('public.tradex_editorial_identity()'),
  ('public.tradex_enforce_alert_limit()'),
  ('public.tradex_enqueue_login_notification(text,text,timestamptz)'),
  ('public.tradex_finish_login_notification(uuid,uuid,text,text,text)'),
  ('public.tradex_guard_daily_call_author()'),
  ('public.tradex_is_admin()'),
  ('public.tradex_login_notification_history()'),
  ('public.tradex_reply_support_ticket(uuid,text)'),
  ('public.tradex_require_admin()'),
  ('public.tradex_seed_role()'),
  ('public.tradex_seed_user()'),
  ('public.tradex_touch_updated_at()'),
  ('public.tradex_update_support_ticket(uuid,text,text)')
)
SELECT 'A7_function_conflicts' AS section, signature,
       to_regprocedure(signature) IS NOT NULL AS signature_already_exists
FROM expected ORDER BY signature
),
a8 AS (
SELECT 'A8_policies' AS section, schemaname, tablename, policyname,
       permissive, roles, cmd
FROM pg_policies WHERE schemaname='public'
ORDER BY tablename, policyname
),
a9 AS (
SELECT 'A9_indexes' AS section, t.relname AS table_name, idx.relname AS index_name,
       i.indisprimary AS primary_key, i.indisunique AS unique_index,
       i.indisvalid AS valid, i.indisready AS ready,
       i.indexprs IS NOT NULL AS has_expressions,
       i.indpred IS NOT NULL AS partial_index,
       ARRAY(SELECT a.attname FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(attnum, ord)
             JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.attnum
             WHERE k.attnum > 0 ORDER BY k.ord) AS column_names
FROM pg_index i JOIN pg_class idx ON idx.oid=i.indexrelid
JOIN pg_class t ON t.oid=i.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace
WHERE n.nspname='public' ORDER BY table_name, index_name
),
a10 AS (
WITH expected(name) AS (VALUES
  ('ai_forecasts_user_symbol'),
  ('ai_usage_period'),
  ('alert_rules_user'),
  ('daily_calls_published_time'),
  ('editorial_kind_rank'),
  ('membership_audit_target_time'),
  ('membership_transactions_status_time'),
  ('membership_transactions_user_time'),
  ('support_messages_ticket'),
  ('support_owner_created'),
  ('support_queue'),
  ('tradex_login_events_actor_time'),
  ('triggered_alerts_user_time'),
  ('watchlist_items_user')
)
SELECT 'A10_index_conflicts' AS section, name AS planned_index,
       to_regclass('public.' || name) IS NOT NULL AS name_already_exists
FROM expected ORDER BY name
),
a11 AS (
SELECT 'A11_triggers' AS section, n.nspname AS table_schema, c.relname AS table_name,
       t.tgname AS trigger_name, t.tgenabled AS enabled_state,
       pn.nspname AS function_schema, p.proname AS function_name
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
JOIN pg_namespace n ON n.oid=c.relnamespace
JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace
WHERE NOT t.tgisinternal AND (n.nspname='public' OR (n.nspname='auth' AND c.relname='users'))
ORDER BY table_schema, table_name, trigger_name
),
a12 AS (
SELECT 'A12_constraints' AS section, c.relname AS table_name, con.conname,
       con.contype AS constraint_type, con.convalidated AS validated,
       con.confdeltype AS foreign_key_delete_action
FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid
JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' ORDER BY table_name, con.conname
),
a13 AS (
SELECT 'A13_history' AS section,
       to_regnamespace('supabase_migrations') IS NOT NULL AS history_schema_exists,
       to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS history_table_exists,
       has_table_privilege(to_regclass('supabase_migrations.schema_migrations'), 'SELECT') AS can_read_history
),
a14 AS (
SELECT 'A14_history_columns' AS section, a.attname AS column_name,
       format_type(a.atttypid,a.atttypmod) AS data_type
FROM pg_attribute a
WHERE a.attrelid=to_regclass('supabase_migrations.schema_migrations')
  AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum
),
a15 AS (
SELECT 'A15_finished' AS section,
       'READ-ONLY inspection only. Review A1-A14; if history exists run script B. No migrations executed.' AS result
)
SELECT jsonb_build_object(
  'A1', (SELECT to_jsonb(r) - 'section' FROM a1 r),
  'A2', (SELECT to_jsonb(r) - 'section' FROM a2 r),
  'A3', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a3 r),
  'A4', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a4 r),
  'A5', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a5 r),
  'A6', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a6 r),
  'A7', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a7 r),
  'A8', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a8 r),
  'A9', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a9 r),
  'A10', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a10 r),
  'A11', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a11 r),
  'A12', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a12 r),
  'A13', (SELECT to_jsonb(r) - 'section' FROM a13 r),
  'A14', (SELECT coalesce(jsonb_agg(to_jsonb(r) - 'section'),'[]'::jsonb) FROM a14 r),
  'A15', (SELECT to_jsonb(r) - 'section' FROM a15 r)
) AS tradex_dev_read_only_preflight;
ROLLBACK;
