-- READ ONLY. Run only after separately approved, explicitly targeted M7 application.
begin transaction isolation level repeatable read read only;
set local statement_timeout='15s';
set local lock_timeout='2s';
set local search_path=pg_catalog;
with required(signature) as (values
 ('public.tradex_research_start(uuid,uuid)'),
 ('public.tradex_research_complete(uuid,uuid,text)')
), workers as (
 select r.signature,p.* from required r left join pg_proc p on p.oid=to_regprocedure(r.signature)
)
select jsonb_build_object(
 'read_only',current_setting('transaction_read_only'),
 'research_functions_exist_pass',(select count(*)=2 and bool_and(oid is not null) from workers),
 'worker_settings_pass',(select bool_and(prosecdef and pg_get_userbyid(proowner)='postgres' and 'search_path=""'=any(proconfig)) from workers),
 'worker_execution_pass',(select bool_and(has_function_privilege('service_role',oid,'EXECUTE') and not has_function_privilege('anon',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE')) from workers),
 'public_execute_denied_pass',(select not exists(select 1 from workers w cross join lateral aclexplode(coalesce(w.proacl,acldefault('f',w.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE')),
 'application_rls_pass',(select count(*)=23 and bool_and(c.relrowsecurity) from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='r'),
 'research_history_recorded_pass',(select count(*)=1 from supabase_migrations.schema_migrations where version='202612090001' and name='hosted_research_quota'),
 'no_unlimited_override_pass',(select count(*)=1 and bool_and(not allow_local_unlimited) from public.ai_security_policy)
) as hosted_research_verification;
rollback;
