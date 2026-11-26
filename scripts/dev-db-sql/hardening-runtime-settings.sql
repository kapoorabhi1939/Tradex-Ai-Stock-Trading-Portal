BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH overrides AS (
 SELECT value FROM pg_db_role_setting s CROSS JOIN LATERAL unnest(s.setconfig) v(value)
 WHERE s.setdatabase IN(0,(SELECT oid FROM pg_database WHERE datname=current_database()))
 AND s.setrole IN(0,(SELECT oid FROM pg_roles WHERE rolname='service_role'),(SELECT oid FROM pg_roles WHERE rolname='authenticated'))
 AND (value LIKE 'default_transaction_isolation=%' OR value LIKE 'default_transaction_read_only=%')
)
SELECT jsonb_build_object(
 'read_only',current_setting('transaction_read_only'),
 'database_default_read_committed_pass',current_setting('default_transaction_isolation')='read committed',
 'database_default_writable_pass',current_setting('default_transaction_read_only')='off',
 'client_service_role_overrides_compatible_pass',NOT EXISTS(SELECT 1 FROM overrides WHERE value NOT IN('default_transaction_isolation=read committed','default_transaction_read_only=off'))
) AS tradex_hardening_runtime_settings;
ROLLBACK;
