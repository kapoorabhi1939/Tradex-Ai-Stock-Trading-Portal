BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='20s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH app_tables AS (
 SELECT c.oid,c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind IN ('r','p')
), app_functions AS (
 SELECT p.* FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND
 (p.proname LIKE 'tradex_%' OR p.proname LIKE 'admin_%' OR p.proname IN ('ensure_free_membership','claim_ai_generation','release_ai_generation','record_ai_forecast'))
), tables AS (
 SELECT c.relname AS name,c.relrowsecurity AS rls,c.relforcerowsecurity AS force_rls,pg_get_userbyid(c.relowner) AS owner,
 coalesce((SELECT array_agg(a.privilege_type ORDER BY a.privilege_type) FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE a.grantee=0),ARRAY[]::text[]) AS public_privileges
 FROM pg_class c JOIN app_tables x ON x.oid=c.oid ORDER BY c.relname
), columns AS (
 SELECT t.relname AS table_name,a.attname AS name,a.attnum AS position,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull AS not_null,
 coalesce(md5(regexp_replace(pg_get_expr(d.adbin,d.adrelid),'[[:space:]]','','g')),'') AS default_hash,
 coalesce((SELECT array_agg(x.privilege_type ORDER BY x.privilege_type) FROM aclexplode(a.attacl) x WHERE x.grantee=0),ARRAY[]::text[]) AS public_column_privileges
 FROM app_tables t JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum>0 AND NOT a.attisdropped
 LEFT JOIN pg_attrdef d ON d.adrelid=t.oid AND d.adnum=a.attnum ORDER BY t.relname,a.attnum
), constraints AS (
 SELECT t.relname AS table_name,c.conname AS name,c.contype::text AS type,c.convalidated AS validated,
 md5(regexp_replace(pg_get_constraintdef(c.oid),'[[:space:]]','','g')) AS definition_hash
 FROM app_tables t JOIN pg_constraint c ON c.conrelid=t.oid WHERE c.contype<>'n' ORDER BY t.relname,c.conname
), indexes AS (
 SELECT t.relname AS table_name,c.relname AS name,i.indisvalid AS valid,i.indisready AS ready,
 md5(regexp_replace(pg_get_indexdef(c.oid),'[[:space:]]','','g')) AS definition_hash
 FROM app_tables t JOIN pg_index i ON i.indrelid=t.oid JOIN pg_class c ON c.oid=i.indexrelid ORDER BY t.relname,c.relname
), policies AS (
 SELECT p.tablename AS table_name,p.policyname AS name,p.roles,p.cmd,p.permissive,
 coalesce(md5(regexp_replace(p.qual,'[[:space:]]','','g')),'') AS using_hash,
 coalesce(md5(regexp_replace(p.with_check,'[[:space:]]','','g')),'') AS check_hash
 FROM pg_policies p JOIN app_tables t ON t.relname=p.tablename WHERE p.schemaname='public' ORDER BY p.tablename,p.policyname
), triggers AS (
 SELECT n.nspname AS schema_name,c.relname AS table_name,t.tgname AS name,t.tgenabled AS enabled,
 md5(regexp_replace(pg_get_triggerdef(t.oid),'[[:space:]]','','g')) AS definition_hash
 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE NOT t.tgisinternal AND (t.tgrelid IN(SELECT oid FROM app_tables) OR (n.nspname='auth' AND c.relname='users' AND t.tgname IN('tradex_user_created','tradex_role_created')))
 ORDER BY n.nspname,c.relname,t.tgname
), functions AS (
 SELECT p.proname AS name,pg_get_function_identity_arguments(p.oid) AS arguments,pg_get_function_result(p.oid) AS result,
 p.prosecdef AS security_definer,p.provolatile::text AS volatility,p.proconfig AS config,pg_get_userbyid(p.proowner) AS owner,
 md5(regexp_replace(p.prosrc,'[[:space:]]','','g')) AS body_hash,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 has_function_privilege('service_role',p.oid,'EXECUTE') AS service_execute,
 EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public_execute,
 pg_has_role('anon',p.proowner,'MEMBER') OR pg_has_role('authenticated',p.proowner,'MEMBER') AS owner_inherited_by_clients
 FROM app_functions p ORDER BY p.proname,pg_get_function_identity_arguments(p.oid)
), table_privileges AS (
 SELECT t.relname AS table_name,r.role_name,v.privilege,has_table_privilege(r.role_name,t.oid,v.privilege) AS granted
 FROM app_tables t CROSS JOIN(VALUES('anon'),('authenticated'),('service_role')) r(role_name)
 CROSS JOIN(VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN')) v(privilege)
 ORDER BY t.relname,r.role_name,v.privilege
), column_privileges AS (
 SELECT t.relname AS table_name,a.attname AS name,r.role_name,v.privilege,has_column_privilege(r.role_name,t.oid,a.attnum,v.privilege) AS granted
 FROM app_tables t JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum>0 AND NOT a.attisdropped
 CROSS JOIN(VALUES('anon'),('authenticated')) r(role_name) CROSS JOIN(VALUES('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) v(privilege)
 ORDER BY t.relname,a.attname,r.role_name,v.privilege
)
SELECT jsonb_build_object(
 'tables',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM tables x),
 'columns',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM columns x),
 'constraints',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM constraints x),
 'indexes',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM indexes x),
 'policies',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM policies x),
 'triggers',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM triggers x),
 'functions',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM functions x),
 'table_privileges',(SELECT jsonb_agg(to_jsonb(x)) FROM table_privileges x),
 'column_privileges',(SELECT jsonb_agg(to_jsonb(x)) FROM column_privileges x),
 'row_counts',jsonb_build_object('auth_users',(SELECT count(*) FROM auth.users),'ai_forecasts',(SELECT count(*) FROM public.ai_forecasts),'ai_generation_claims',(SELECT count(*) FROM public.ai_generation_claims),'ai_usage',(SELECT count(*) FROM public.ai_usage),'alert_rules',(SELECT count(*) FROM public.alert_rules),'daily_calls',(SELECT count(*) FROM public.daily_calls),'editorial_entries',(SELECT count(*) FROM public.editorial_entries),'membership_audit_log',(SELECT count(*) FROM public.membership_audit_log),'membership_transactions',(SELECT count(*) FROM public.membership_transactions),'memberships',(SELECT count(*) FROM public.memberships),'portfolio_holdings',(SELECT count(*) FROM public.portfolio_holdings),'profiles',(SELECT count(*) FROM public.profiles),'support_messages',(SELECT count(*) FROM public.support_messages),'support_tickets',(SELECT count(*) FROM public.support_tickets),'tradex_admins',(SELECT count(*) FROM public.tradex_admins),'tradex_login_deliveries',(SELECT count(*) FROM public.tradex_login_deliveries),'tradex_login_events',(SELECT count(*) FROM public.tradex_login_events),'triggered_alerts',(SELECT count(*) FROM public.triggered_alerts),'user_roles',(SELECT count(*) FROM public.user_roles),'watchlist_items',(SELECT count(*) FROM public.watchlist_items),'watchlists',(SELECT count(*) FROM public.watchlists))
) AS tradex_stage_inventory;
ROLLBACK;
