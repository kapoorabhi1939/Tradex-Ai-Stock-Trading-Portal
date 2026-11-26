-- MIGRATION 1 PRIVILEGE SOURCE DIAGNOSTICS — READ ONLY, before AND after correction.
-- Verify dashboard target /project/xukxyovhsfwpqpzlhsml/.
-- No user data, credentials, function bodies or application functions are read/executed.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH expected(name) AS (VALUES
 ('profiles'),('watchlists'),('watchlist_items'),
 ('portfolio_holdings'),('alert_rules'),('triggered_alerts')
), targets AS (
 SELECT e.name,c.oid,c.relowner,c.relacl,c.relrowsecurity
 FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass('public.'||e.name)
), effective AS (
 SELECT t.name,t.oid IS NOT NULL AS exists,pg_get_userbyid(t.relowner) AS owner,
        t.relrowsecurity AS rls_enabled,
        has_table_privilege('authenticated',t.oid,'TRUNCATE') AS authenticated_truncate,
        has_table_privilege('authenticated',t.oid,'REFERENCES') AS authenticated_references,
        has_table_privilege('authenticated',t.oid,'TRIGGER') AS authenticated_trigger,
        has_table_privilege('authenticated',t.oid,'MAINTAIN') AS authenticated_maintain,
        has_any_column_privilege('authenticated',t.oid,'REFERENCES') AS authenticated_any_column_references,
        has_table_privilege('authenticated',t.oid,'SELECT') AS authenticated_select,
        has_table_privilege('authenticated',t.oid,'INSERT') AS authenticated_insert,
        has_table_privilege('authenticated',t.oid,'UPDATE') AS authenticated_update,
        has_table_privilege('authenticated',t.oid,'DELETE') AS authenticated_delete
 FROM targets t ORDER BY t.name
), table_acl AS (
 SELECT t.name AS table_name,
        CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS grantee,
        pg_get_userbyid(a.grantor) AS grantor,a.privilege_type,a.is_grantable,
        CASE WHEN a.grantee=0 THEN true ELSE pg_has_role('authenticated',a.grantee,'USAGE') END AS effective_for_authenticated
 FROM targets t CROSS JOIN LATERAL aclexplode(coalesce(t.relacl,acldefault('r',t.relowner))) a
 ORDER BY t.name,grantee,a.privilege_type
), column_acl AS (
 SELECT t.name AS table_name,col.attname AS column_name,
        CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS grantee,
        pg_get_userbyid(a.grantor) AS grantor,a.privilege_type,a.is_grantable,
        CASE WHEN a.grantee=0 THEN true ELSE pg_has_role('authenticated',a.grantee,'USAGE') END AS effective_for_authenticated
 FROM targets t JOIN pg_attribute col ON col.attrelid=t.oid AND col.attnum>0 AND NOT col.attisdropped
 CROSS JOIN LATERAL aclexplode(col.attacl) a
 ORDER BY t.name,col.attname,grantee,a.privilege_type
), reachable_roles AS (
 SELECT r.rolname,r.rolinherit,r.rolsuper,r.rolbypassrls,
        pg_has_role('authenticated',r.oid,'MEMBER') AS membership_reachable,
        pg_has_role('authenticated',r.oid,'USAGE') AS effective_without_set_role,
        pg_has_role('authenticated',r.oid,'SET') AS may_set_role
 FROM pg_roles r
 WHERE r.rolname='authenticated' OR pg_has_role('authenticated',r.oid,'MEMBER')
 ORDER BY r.rolname
), defaults AS (
 SELECT pg_get_userbyid(d.defaclrole) AS object_creator,
        CASE WHEN d.defaclnamespace=0 THEN '(GLOBAL)' ELSE n.nspname END AS scope,
        CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee)::text END AS grantee,
        pg_get_userbyid(a.grantor) AS grantor,a.privilege_type,a.is_grantable
 FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace
 CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE d.defaclobjtype='r' AND (d.defaclnamespace=0 OR n.nspname='public')
   AND d.defaclrole IN (SELECT relowner FROM targets)
 ORDER BY object_creator,scope,grantee,a.privilege_type
), unwanted_sources AS (
 SELECT 'table'::text AS source,table_name,NULL::text AS column_name,grantee,grantor,privilege_type,is_grantable
 FROM table_acl WHERE effective_for_authenticated AND privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
 UNION ALL
 SELECT 'column',table_name,column_name::text,grantee,grantor,privilege_type,is_grantable
 FROM column_acl WHERE effective_for_authenticated AND privilege_type='REFERENCES'
)
SELECT jsonb_build_object(
 'transaction_read_only',current_setting('transaction_read_only'),
 'effective_table_privileges',(SELECT jsonb_agg(to_jsonb(r)) FROM effective r),
 'unwanted_effective_grant_sources',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM unwanted_sources r),
 'table_acl',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM table_acl r),
 'column_acl',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM column_acl r),
 'authenticated_reachable_roles',(SELECT jsonb_agg(to_jsonb(r)) FROM reachable_roles r),
 'current_table_creator_default_acls',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM defaults r),
 'note','Current ACLs can explain effective grants but cannot prove their historical origin. Default ACL changes do not alter existing tables.'
) AS tradex_m1_privilege_diagnostics;
ROLLBACK;
