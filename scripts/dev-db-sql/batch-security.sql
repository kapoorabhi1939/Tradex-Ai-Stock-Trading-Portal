BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
SELECT jsonb_build_object(
 'transaction_read_only',current_setting('transaction_read_only'),
 'auth_users',(SELECT count(*) FROM auth.users),
 'legacy_admin_entries',(SELECT count(*) FROM public.tradex_admins),
 'authenticated_public_usage',has_schema_privilege('authenticated','public','USAGE'),
 'service_public_usage',has_schema_privilege('service_role','public','USAGE'),
 'client_roles',(SELECT jsonb_agg(jsonb_build_object('name',r.rolname,'superuser',r.rolsuper,'bypass_rls',r.rolbypassrls,'can_create_public',has_schema_privilege(r.rolname,'public','CREATE'),'inherits_postgres',pg_has_role(r.rolname,'postgres','MEMBER'))) FROM pg_roles r WHERE r.rolname IN ('anon','authenticated'))
) AS tradex_dev_batch_security;
ROLLBACK;
