-- TRADEX DEV READ-ONLY MIGRATION HISTORY (B)
-- Run ONLY if A13 says history_table_exists=true, can_read_history=true,
-- and A14 includes the version column. Otherwise SKIP this file.
-- Verify dashboard URL /project/xukxyovhsfwpqpzlhsml/ first.
-- Reads version identifiers ONLY; never reads the statements column or user rows.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL lock_timeout = '2s';
SET LOCAL search_path = pg_catalog;
WITH planned(version,migration_order) AS (VALUES
 ('202609100001',1),('202609160001',2),('202610070001',3),
 ('202610200001',4),('202610270001',5)
), planned_history AS (
 SELECT p.migration_order,p.version,EXISTS(
  SELECT 1 FROM supabase_migrations.schema_migrations h WHERE h.version::text=p.version
 ) AS already_recorded FROM planned p ORDER BY p.migration_order
), existing_history AS (
 SELECT h.version::text AS version,CASE WHEN h.version::text IN
 ('202609100001','202609160001','202610070001','202610200001','202610270001')
 THEN 'Planned TradeX version recorded: inspect objects; do not reapply'
 ELSE 'Other recorded version: review before application' END AS interpretation
 FROM supabase_migrations.schema_migrations h ORDER BY h.version::text
)
SELECT jsonb_build_object(
 'planned',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM planned_history r),
 'existing',(SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) FROM existing_history r)
) AS tradex_dev_read_only_migration_history;
ROLLBACK;
