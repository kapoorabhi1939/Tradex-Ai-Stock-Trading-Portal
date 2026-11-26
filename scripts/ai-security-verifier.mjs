import { writeFile } from "node:fs/promises";
export async function prepareHardeningVerifier(query) {
  const signatures = [
    "tradex_effective_plan",
    "tradex_ai_allowance",
    "tradex_ai_ensure_account",
    "tradex_ai_expire",
    "tradex_valid_forecast",
    "tradex_ai_reserve",
    "tradex_ai_start",
    "tradex_ai_complete",
    "tradex_ai_fail",
    "tradex_ai_budget_status",
    "tradex_enforce_alert_limit",
    "claim_ai_generation",
    "release_ai_generation",
    "record_ai_forecast",
    "tradex_touch_updated_at",
    "tradex_seed_user",
    "tradex_require_admin",
    "tradex_seed_role",
    "tradex_guard_daily_call_author",
    "tradex_editorial_identity",
  ];
  const expected = (
    await query(
      `select p.oid::regprocedure::text signature,p.prosecdef security_definer,p.proconfig config,
 md5(regexp_replace(p.prosrc,'[[:space:]]','','g')) body_hash,pg_get_userbyid(p.proowner) owner,
 has_function_privilege('anon',p.oid,'EXECUTE') anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated_execute,has_function_privilege('service_role',p.oid,'EXECUTE') service_execute
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1::text[]) order by p.proname`,
      [signatures],
    )
  ).rows;
  // Explicit public qualification must not depend on the connection's search_path.
  for (const e of expected)
    if (!e.signature.startsWith("public."))
      e.signature = "public." + e.signature;
  const sql = `-- READ ONLY / SQL and ACL acceptance after the separately approved hardening migration.
-- Metadata only; no user records, provider calls or quota-mutating RPCs.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH expected AS(SELECT * FROM jsonb_to_recordset($spec$${JSON.stringify(expected)}$spec$::jsonb) e(signature text,security_definer boolean,config text[],body_hash text,owner text,anon_execute boolean,authenticated_execute boolean,service_execute boolean)),
function_checks AS(
 SELECT e.signature,p.oid IS NOT NULL AS exists,
 coalesce(p.prosecdef=e.security_definer AND p.proconfig IS NOT DISTINCT FROM e.config AND pg_get_userbyid(p.proowner)=e.owner AND md5(regexp_replace(p.prosrc,'[[:space:]]','','g'))=e.body_hash,false) AS source_settings_match,
 coalesce(has_function_privilege('anon',p.oid,'EXECUTE')=e.anon_execute AND has_function_privilege('authenticated',p.oid,'EXECUTE')=e.authenticated_execute AND has_function_privilege('service_role',p.oid,'EXECUTE')=e.service_execute,false) AS grants_match,
 coalesce(NOT pg_has_role('anon',p.proowner,'MEMBER') AND NOT pg_has_role('authenticated',p.proowner,'MEMBER'),false) AS owner_isolated,
 NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public_denied
 FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(e.signature)
), new_tables(name) AS(VALUES('ai_quota_accounts'),('ai_forecast_reservations'),('ai_security_policy')),
table_checks AS(
 SELECT e.name,c.oid IS NOT NULL AS exists,coalesce(c.relrowsecurity,false) AS rls_enabled FROM new_tables e LEFT JOIN pg_class c ON c.oid=to_regclass('public.'||e.name)
), privileges AS(
 SELECT e.name,r.role_name,v.privilege,coalesce(has_table_privilege(r.role_name,to_regclass('public.'||e.name),v.privilege),false) AS granted,
 (e.name='ai_quota_accounts' AND r.role_name='authenticated' AND v.privilege='SELECT') AS expected
 FROM new_tables e CROSS JOIN(VALUES('anon'),('authenticated'),('service_role')) r(role_name)
 CROSS JOIN(VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN')) v(privilege)
), summary AS(SELECT
 (SELECT bool_and(exists AND rls_enabled) FROM table_checks) AS new_tables_rls_pass,
 (SELECT bool_and(exists AND source_settings_match AND grants_match AND owner_isolated AND public_denied) FROM function_checks) AS trusted_and_retired_functions_pass,
 (SELECT bool_and(granted=expected) FROM privileges) AS new_tables_least_privilege_pass,
 (SELECT count(*)=1 FROM pg_policies WHERE schemaname='public' AND tablename='ai_quota_accounts' AND policyname='quota_owner_read' AND cmd='SELECT' AND roles=ARRAY['authenticated'::name] AND lower(regexp_replace(qual,'[[:space:]()]','','g'))='user_id=selectauth.uidasuid') AS quota_rls_policy_pass,
 (SELECT count(*)=0 FROM pg_policies WHERE schemaname='public' AND tablename IN('ai_forecast_reservations','ai_security_policy')) AS private_worker_tables_pass,
 (SELECT count(*)=4 FROM pg_attribute WHERE attrelid=to_regclass('public.ai_forecasts') AND attnum>0 AND NOT attisdropped AND attname IN('trusted_at','provenance_version','reservation_id','provider_model')) AS provenance_columns_pass,
 (SELECT bool_and(relrowsecurity) AND count(*)=23 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r') AS all_application_rls_pass,
 (SELECT NOT EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN(VALUES('anon'),('authenticated')) r(role_name) CROSS JOIN(VALUES('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN')) v(privilege) WHERE n.nspname='public' AND c.relkind='r' AND has_table_privilege(r.role_name,c.oid,v.privilege))) AS all_tables_excessive_client_privileges_denied_pass,
 (SELECT NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE n.nspname='public' AND a.grantee=0 AND a.privilege_type='EXECUTE')) AS all_public_function_execute_denied_pass,
 (SELECT bool_and(has_table_privilege('authenticated',to_regclass('public.'||name),privilege)) FROM (VALUES('profiles'),('watchlists'),('watchlist_items'),('portfolio_holdings'),('alert_rules')) t(name) CROSS JOIN(VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE')) v(privilege)) AND has_table_privilege('authenticated','public.triggered_alerts','SELECT') AND has_table_privilege('authenticated','public.triggered_alerts','INSERT') AND NOT has_table_privilege('authenticated','public.triggered_alerts','UPDATE,DELETE') AS original_crud_preserved_pass,
 (SELECT bool_and(NOT rolsuper AND NOT rolbypassrls AND NOT has_schema_privilege(rolname,'public','CREATE') AND NOT pg_has_role(rolname,'postgres','MEMBER')) FROM pg_roles WHERE rolname IN('anon','authenticated')) AS client_roles_unprivileged_pass,
 (SELECT count(*)=1 FROM public.ai_security_policy WHERE singleton AND NOT allow_local_unlimited) AS unlimited_disabled_pass
)
SELECT jsonb_build_object('transaction_read_only',current_setting('transaction_read_only'),'summary',(SELECT to_jsonb(s) FROM summary s),'functions',(SELECT jsonb_agg(to_jsonb(f)) FROM function_checks f),'privilege_mismatches',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) FROM privileges p WHERE granted<>expected)) AS tradex_ai_hardening_verification;
ROLLBACK;
`;
  await writeFile("docs/TRADEX_AI_HARDENING_VERIFY.sql", sql);
  return sql;
}
