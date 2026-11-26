BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH names(name) AS (VALUES
 ('profiles'),('watchlists'),('watchlist_items'),('portfolio_holdings'),('alert_rules'),('triggered_alerts'),
 ('memberships'),('membership_transactions'),('ai_forecasts'),('ai_generation_claims'),('ai_usage'),('tradex_admins'),('membership_audit_log'),
 ('user_roles'),('daily_calls'),('tradex_login_events'),('tradex_login_deliveries'),('editorial_entries'),('support_tickets'),('support_messages')
), tables AS (
 SELECT c.relname AS name,c.relrowsecurity AS rls_enabled,pg_get_userbyid(c.relowner) AS owner
 FROM names e JOIN pg_class c ON c.oid=to_regclass('public.'||e.name) ORDER BY c.relname
), roles AS (
 SELECT rolname,rolsuper,rolbypassrls,rolinherit FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') ORDER BY rolname
), policies AS (
 SELECT p.tablename,p.policyname,p.roles,p.cmd,p.permissive FROM pg_policies p JOIN names n ON n.name=p.tablename WHERE p.schemaname='public' ORDER BY p.tablename,p.policyname
), indexes AS (
 SELECT t.relname AS table_name,c.relname AS name,i.indisvalid AS valid,i.indisprimary AS primary_key,i.indisunique AS unique_index
 FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_class t ON t.oid=i.indrelid JOIN names n ON t.oid=to_regclass('public.'||n.name) ORDER BY t.relname,c.relname
), functions AS (
 SELECT p.proname AS name,pg_get_function_identity_arguments(p.oid) AS identity_arguments,p.prosecdef AS security_definer,
 pg_get_userbyid(p.proowner) AS owner,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public_execute
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND
 (p.proname LIKE 'tradex_%' OR p.proname LIKE 'admin_%' OR p.proname IN ('ensure_free_membership','claim_ai_generation','release_ai_generation','record_ai_forecast')) ORDER BY p.proname
), maintain_grants AS (
 SELECT n.name,r.role_name,has_table_privilege(r.role_name,to_regclass('public.'||n.name),'MAINTAIN') AS granted
 FROM names n CROSS JOIN (VALUES('anon'),('authenticated')) r(role_name) WHERE to_regclass('public.'||n.name) IS NOT NULL ORDER BY n.name,r.role_name
), default_grants AS (
 SELECT pg_get_userbyid(d.defaclrole) AS creator,CASE WHEN d.defaclnamespace=0 THEN '(GLOBAL)' ELSE n.nspname END AS scope,
 CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS grantee,a.privilege_type
 FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE d.defaclobjtype IN ('r','f') AND (d.defaclnamespace=0 OR n.nspname='public') ORDER BY creator,scope,grantee,a.privilege_type
)
SELECT jsonb_build_object(
 'server_version',current_setting('server_version'),
 'transaction_read_only',current_setting('transaction_read_only'),
 'tables',(SELECT jsonb_agg(to_jsonb(r)) FROM tables r),
 'roles',(SELECT jsonb_agg(to_jsonb(r)) FROM roles r),
 'policies',(SELECT jsonb_agg(to_jsonb(r)) FROM policies r),
 'indexes',(SELECT jsonb_agg(to_jsonb(r)) FROM indexes r),
 'functions',(SELECT jsonb_agg(to_jsonb(r)) FROM functions r),
 'maintain_grants',(SELECT jsonb_agg(to_jsonb(r)) FROM maintain_grants r),
 'creator_default_grants',(SELECT jsonb_agg(to_jsonb(r)) FROM default_grants r),
 'history_exists',to_regclass('supabase_migrations.schema_migrations') IS NOT NULL,
 'all_expected_table_availability',(SELECT jsonb_agg(jsonb_build_object('name',name,'exists',to_regclass('public.'||name) IS NOT NULL)) FROM names)
) AS tradex_dev_catalog;
ROLLBACK;
