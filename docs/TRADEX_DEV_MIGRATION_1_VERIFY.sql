-- MIGRATION 1 POST-APPLICATION VERIFICATION — READ ONLY
-- Run ONLY in TradeX Dev: dashboard /project/xukxyovhsfwpqpzlhsml/.
-- Does not apply migrations, insert records, create users or invoke app functions.
-- One JSON SELECT result; keep the READ ONLY wrapper intact.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH expected_tables(name,columns,checks,fks,uniques) AS (VALUES
 ('profiles',ARRAY['id','display_name','created_at','updated_at'],1,1,0),
 ('watchlists',ARRAY['id','user_id','name','created_at'],1,1,2),
 ('watchlist_items',ARRAY['id','user_id','watchlist_id','ticker','created_at'],1,2,1),
 ('portfolio_holdings',ARRAY['id','user_id','ticker','shares','average_cost','created_at','updated_at'],3,1,1),
 ('alert_rules',ARRAY['id','user_id','ticker','condition_type','threshold','enabled','created_at','updated_at'],3,1,2),
 ('triggered_alerts',ARRAY['id','user_id','alert_rule_id','ticker','trigger_value','message','dataset_version','triggered_at'],2,2,1)
), table_checks AS (
 SELECT e.name,c.oid IS NOT NULL AS exists,
        coalesce(c.relkind='r',false) AS ordinary_table,
        coalesce(c.relrowsecurity,false) AS rls_enabled,
        ARRAY(SELECT a.attname::text FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum)=e.columns AS columns_match,
        (SELECT count(*)=1 FROM pg_constraint x WHERE x.conrelid=c.oid AND x.contype='p') AS primary_key_matches,
        (SELECT count(*)=e.checks FROM pg_constraint x WHERE x.conrelid=c.oid AND x.contype='c') AS check_count_matches,
        (SELECT count(*)=e.fks FROM pg_constraint x WHERE x.conrelid=c.oid AND x.contype='f') AS foreign_key_count_matches,
        (SELECT count(*)=e.uniques FROM pg_constraint x WHERE x.conrelid=c.oid AND x.contype='u') AS unique_count_matches,
        NOT EXISTS(SELECT 1 FROM pg_constraint x WHERE x.conrelid=c.oid AND NOT x.convalidated) AS all_constraints_validated
 FROM expected_tables e LEFT JOIN pg_class c ON c.oid=to_regclass('public.'||e.name)
), expected_policies(table_name,name,command,using_normalized,check_normalized) AS (VALUES
 ('profiles','profiles_owner','ALL','selectauth.uidasuid=id','selectauth.uidasuid=id'),
 ('watchlists','watchlists_owner','ALL','selectauth.uidasuid=user_id','selectauth.uidasuid=user_id'),
 ('watchlist_items','watchlist_items_owner','ALL','selectauth.uidasuid=user_id','selectauth.uidasuid=user_id'),
 ('portfolio_holdings','holdings_owner','ALL','selectauth.uidasuid=user_id','selectauth.uidasuid=user_id'),
 ('alert_rules','rules_owner','ALL','selectauth.uidasuid=user_id','selectauth.uidasuid=user_id'),
 ('triggered_alerts','triggered_read','SELECT','selectauth.uidasuid=user_id',''),
 ('triggered_alerts','triggered_insert','INSERT','','selectauth.uidasuid=user_id')
), policy_checks AS (
 SELECT e.table_name,e.name,p.policyname IS NOT NULL AS exists,
        coalesce(p.cmd=e.command,false) AS command_matches,
        coalesce(p.roles=ARRAY['authenticated'::name],false) AS roles_match,
        coalesce(p.permissive='PERMISSIVE',false) AS permissive_matches,
        lower(regexp_replace(coalesce(p.qual,''),'[[:space:]()]','','g'))=e.using_normalized AS using_matches,
        lower(regexp_replace(coalesce(p.with_check,''),'[[:space:]()]','','g'))=e.check_normalized AS with_check_matches
 FROM expected_policies e LEFT JOIN pg_policies p ON p.schemaname='public' AND p.tablename=e.table_name AND p.policyname=e.name
), extra_policies AS (
 SELECT p.tablename,p.policyname FROM pg_policies p
 JOIN expected_tables e ON e.name=p.tablename WHERE p.schemaname='public'
 AND NOT EXISTS(SELECT 1 FROM expected_policies x WHERE x.table_name=p.tablename AND x.name=p.policyname)
), privilege_checks AS (
 SELECT e.name AS table_name,r.role_name,v.privilege,
        coalesce(has_table_privilege(r.role_name,to_regclass('public.'||e.name),v.privilege),false) AS granted,
        r.role_name='authenticated' AND
          (v.privilege IN ('SELECT','INSERT') OR (e.name<>'triggered_alerts' AND v.privilege IN ('UPDATE','DELETE'))) AS expected
 FROM expected_tables e CROSS JOIN (VALUES('anon'),('authenticated')) r(role_name)
 CROSS JOIN (VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN')) v(privilege)
), expected_indexes(name,table_name,columns) AS (VALUES
 ('watchlist_items_user','watchlist_items',ARRAY['user_id']),
 ('alert_rules_user','alert_rules',ARRAY['user_id','enabled']),
 ('triggered_alerts_user_time','triggered_alerts',ARRAY['user_id','triggered_at'])
), index_checks AS (
 SELECT e.name,i.indexrelid IS NOT NULL AS exists,
        coalesce(i.indrelid=to_regclass('public.'||e.table_name),false) AS table_matches,
        coalesce(i.indisvalid AND i.indisready,false) AS valid_and_ready,
        ARRAY(SELECT a.attname::text FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(attnum,ord)
              JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.attnum ORDER BY k.ord)=e.columns AS columns_match,
        pg_get_indexdef(i.indexrelid) AS definition
 FROM expected_indexes e LEFT JOIN pg_index i ON i.indexrelid=to_regclass('public.'||e.name)
), function_check AS (
 SELECT p.oid IS NOT NULL AS exists,
        coalesce(NOT p.prosecdef,false) AS security_invoker,
        coalesce(p.prorettype='pg_catalog.trigger'::regtype,false) AS returns_trigger,
        coalesce(p.proconfig @> ARRAY['search_path=""'],false) AS empty_search_path,
        coalesce(regexp_replace(p.prosrc,'[[:space:]]','','g')='beginnew.updated_at=now();returnnew;end;',false) AS body_matches
 FROM (VALUES(1)) seed(n) LEFT JOIN pg_proc p ON p.oid=to_regprocedure('public.tradex_touch_updated_at()')
), expected_triggers(table_name,name) AS (VALUES
 ('profiles','profiles_updated'),('portfolio_holdings','holdings_updated'),('alert_rules','rules_updated')
), trigger_checks AS (
 SELECT e.table_name,e.name,t.oid IS NOT NULL AS exists,
        coalesce(t.tgtype=19,false) AS before_update_each_row,
        coalesce(t.tgenabled='O',false) AS enabled,
        coalesce(t.tgfoid=to_regprocedure('public.tradex_touch_updated_at()'),false) AS function_matches
 FROM expected_triggers e LEFT JOIN pg_trigger t ON t.tgrelid=to_regclass('public.'||e.table_name) AND t.tgname=e.name AND NOT t.tgisinternal
), constraint_details AS (
 SELECT e.name AS table_name,x.conname,x.contype AS type,x.convalidated AS validated,
        pg_get_constraintdef(x.oid,true) AS definition
 FROM expected_tables e JOIN pg_constraint x ON x.conrelid=to_regclass('public.'||e.name)
 ORDER BY e.name,x.conname
), nulls_not_distinct_check AS (
 SELECT EXISTS(SELECT 1 FROM pg_index i WHERE i.indrelid=to_regclass('public.alert_rules')
   AND i.indisunique AND i.indisvalid AND i.indnullsnotdistinct
   AND ARRAY(SELECT a.attname::text FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(attnum,ord)
             JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.attnum ORDER BY k.ord)
       =ARRAY['user_id','ticker','condition_type','threshold']) AS matches
), summary AS (
 SELECT
   (SELECT bool_and(exists AND ordinary_table AND rls_enabled AND columns_match AND primary_key_matches AND check_count_matches AND foreign_key_count_matches AND unique_count_matches AND all_constraints_validated) FROM table_checks) AS tables_and_constraints_pass,
   (SELECT bool_and(exists AND command_matches AND roles_match AND permissive_matches AND using_matches AND with_check_matches) FROM policy_checks) AND NOT EXISTS(SELECT 1 FROM extra_policies) AS policies_pass,
   (SELECT bool_and(granted=expected) FROM privilege_checks) AS least_privilege_checks_pass,
   (SELECT bool_and(exists AND table_matches AND valid_and_ready AND columns_match) FROM index_checks) AS explicit_indexes_pass,
   (SELECT exists AND security_invoker AND returns_trigger AND empty_search_path AND body_matches FROM function_check) AS timestamp_function_pass,
   (SELECT bool_and(exists AND before_update_each_row AND enabled AND function_matches) FROM trigger_checks) AS triggers_pass,
   (SELECT matches FROM nulls_not_distinct_check) AS alert_duplicate_constraint_pass
)
SELECT jsonb_build_object(
 'transaction_read_only',current_setting('transaction_read_only'),
 'summary',(SELECT to_jsonb(r) FROM summary r),
 'tables',(SELECT jsonb_agg(to_jsonb(r)) FROM table_checks r),
 'policies',(SELECT jsonb_agg(to_jsonb(r)) FROM policy_checks r),
 'unexpected_policies',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM extra_policies r),
 'privileges',(SELECT jsonb_agg(to_jsonb(r)) FROM privilege_checks r),
 'explicit_indexes',(SELECT jsonb_agg(to_jsonb(r)) FROM index_checks r),
 'timestamp_function',(SELECT to_jsonb(r) FROM function_check r),
 'triggers',(SELECT jsonb_agg(to_jsonb(r)) FROM trigger_checks r),
 'constraint_definitions',(SELECT jsonb_agg(to_jsonb(r)) FROM constraint_details r),
 'note','Catalog verification only. No users or test records created. Runtime cross-user RLS tests remain separately gated.'
) AS tradex_migration_1_verification;
ROLLBACK;
