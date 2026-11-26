-- MANUAL DEV CORRECTION M1-P1 — DO NOT APPLY TO PRODUCTION.
-- Verify SQL Editor dashboard target /project/xukxyovhsfwpqpzlhsml/ FIRST.
-- This cannot establish project identity using current_database() (usually postgres).
-- Apply only after Migration 1 succeeded. Do not rerun Migration 1.
-- Removes only three direct authenticated table privileges; no DML/rows/RLS/defaults changed.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='15s';

REVOKE TRUNCATE, REFERENCES, TRIGGER
ON TABLE public.profiles, public.watchlists, public.watchlist_items,
         public.portfolio_holdings, public.alert_rules, public.triggered_alerts
FROM authenticated;

-- Fail atomically if PUBLIC, inherited roles, ownership or column-level REFERENCES
-- still provide these privileges. Do not broaden revocation or role changes automatically.
DO $m1_privilege_guard$
DECLARE target regclass;
BEGIN
  FOR target IN
    SELECT name::regclass FROM (VALUES
      ('public.profiles'),('public.watchlists'),('public.watchlist_items'),
      ('public.portfolio_holdings'),('public.alert_rules'),('public.triggered_alerts')
    ) expected(name)
  LOOP
    IF has_table_privilege('authenticated',target,'TRUNCATE')
       OR has_table_privilege('authenticated',target,'REFERENCES')
       OR has_table_privilege('authenticated',target,'TRIGGER')
       OR has_any_column_privilege('authenticated',target,'REFERENCES') THEN
      RAISE EXCEPTION 'Extra effective privileges remain on %. Review PUBLIC, inherited-role, ownership and column grants. Correction rolled back; no broader revocation attempted.', target;
    END IF;
  END LOOP;
END;
$m1_privilege_guard$;
COMMIT;
