BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
SELECT r.role_name,
 has_schema_privilege(r.role_name,'supabase_migrations','CREATE') AS can_create_history_objects,
 has_schema_privilege(r.role_name,'supabase_migrations','USAGE') AS schema_usage,
 v.privilege,
 has_table_privilege(r.role_name,'supabase_migrations.schema_migrations',v.privilege) AS table_granted,
 has_schema_privilege(r.role_name,'supabase_migrations','USAGE') AND
 has_table_privilege(r.role_name,'supabase_migrations.schema_migrations',v.privilege) AS effectively_accessible
FROM (VALUES('anon'),('authenticated')) r(role_name)
CROSS JOIN (VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN')) v(privilege)
ORDER BY r.role_name,v.privilege;
ROLLBACK;
