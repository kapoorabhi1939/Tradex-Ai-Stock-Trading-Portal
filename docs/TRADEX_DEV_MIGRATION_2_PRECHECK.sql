-- MIGRATION 2 PRECHECK — READ ONLY; TradeX Dev xukxyovhsfwpqpzlhsml ONLY.
-- Complete the separate post-M1-P1 diagnostics first; do not run Migration 2 yet.
-- Verify dashboard URL project reference. SQL current_database() cannot prove it.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH m1(name) AS (VALUES
 ('public.profiles'),('public.watchlists'),('public.watchlist_items'),
 ('public.portfolio_holdings'),('public.alert_rules'),('public.triggered_alerts')
), m1_checks AS (
 SELECT name,to_regclass(name) IS NOT NULL AS exists,
 coalesce((SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass(name)),false) AS rls_enabled,
 coalesce(NOT has_table_privilege('authenticated',to_regclass(name),'TRUNCATE'),false)
 AND coalesce(NOT has_table_privilege('authenticated',to_regclass(name),'REFERENCES'),false)
 AND coalesce(NOT has_table_privilege('authenticated',to_regclass(name),'TRIGGER'),false)
 AND coalesce(NOT has_any_column_privilege('authenticated',to_regclass(name),'REFERENCES'),false) AS extra_authenticated_rights_absent
 FROM m1
), planned_tables(name) AS (VALUES ('public.memberships'),('public.membership_transactions'),('public.ai_forecasts'),('public.ai_generation_claims'),('public.ai_usage'),('public.tradex_admins'),('public.membership_audit_log')),
planned_functions(signature) AS (VALUES ('public.tradex_enforce_alert_limit()'),('public.tradex_is_admin()'),('public.tradex_require_admin()'),('public.tradex_seed_user()'),('public.ensure_free_membership()'),('public.claim_ai_generation(text,text)'),('public.release_ai_generation(text,text)'),('public.record_ai_forecast(text,text,timestamptz,jsonb,jsonb,timestamptz)'),('public.admin_overview()'),('public.admin_users()'),('public.admin_memberships()'),('public.admin_membership_transactions()'),('public.admin_ai_status()'),('public.admin_analytics()'),('public.admin_set_membership(uuid,text)')),
planned_indexes(name) AS (VALUES ('public.membership_transactions_user_time'),('public.membership_transactions_status_time'),('public.ai_forecasts_user_symbol'),('public.ai_usage_period'),('public.membership_audit_target_time')),
table_conflicts AS (SELECT name,to_regclass(name) IS NOT NULL AS exists FROM planned_tables),
function_conflicts AS (SELECT signature,to_regprocedure(signature) IS NOT NULL AS exists FROM planned_functions),
index_conflicts AS (SELECT name,to_regclass(name) IS NOT NULL AS exists FROM planned_indexes),
trigger_conflicts AS (
 SELECT 'public.memberships'::text AS table_name,'memberships_updated'::text AS trigger_name,
 EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.memberships') AND tgname='memberships_updated') AS exists
 UNION ALL SELECT 'public.alert_rules','alert_membership_limit',EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.alert_rules') AND tgname='alert_membership_limit')
 UNION ALL SELECT 'auth.users','tradex_user_created',EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('auth.users') AND tgname='tradex_user_created')
), prerequisites AS (
 SELECT current_setting('server_version') AS postgres_version,
 current_setting('server_version_num')::integer>=150000 AS version_compatible,
 to_regprocedure('public.tradex_touch_updated_at()') IS NOT NULL AS m1_timestamp_function_exists,
 to_regprocedure('auth.uid()') IS NOT NULL AS managed_auth_uid_exists,
 to_regprocedure('auth.jwt()') IS NOT NULL AS managed_auth_jwt_exists,
 to_regprocedure('pg_catalog.gen_random_uuid()') IS NOT NULL AS uuid_exists,
 to_regclass('auth.users') IS NOT NULL AS managed_auth_users_exists,
 (SELECT count(*) FROM auth.users) AS existing_auth_users_to_receive_free_membership,
 to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS cli_history_table_exists
)
SELECT jsonb_build_object(
 'transaction_read_only',current_setting('transaction_read_only'),
 'prerequisites',(SELECT to_jsonb(r) FROM prerequisites r),
 'm1_checks',(SELECT jsonb_agg(to_jsonb(r)) FROM m1_checks r),
 'planned_table_conflicts',(SELECT jsonb_agg(to_jsonb(r)) FROM table_conflicts r),
 'planned_function_conflicts',(SELECT jsonb_agg(to_jsonb(r)) FROM function_conflicts r),
 'planned_index_conflicts',(SELECT jsonb_agg(to_jsonb(r)) FROM index_conflicts r),
 'planned_trigger_conflicts',(SELECT jsonb_agg(to_jsonb(r)) FROM trigger_conflicts r),
 'note','Expected: all M1 checks true, all planned object exists fields false. Investigate unexpected Auth user count/history. This is not authorization to execute Migration 2.'
) AS tradex_migration_2_precheck;
ROLLBACK;