-- PROPOSED ONLY — requires explicit Dev-only approval before execution.
-- Scope M1-P2: xukxyovhsfwpqpzlhsml; six existing Migration 1 tables only.
-- Does not alter the applied M1 or M1-P1 source files, DML rights, policies or defaults.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='15s';
REVOKE MAINTAIN ON TABLE
 public.profiles,public.watchlists,public.watchlist_items,
 public.portfolio_holdings,public.alert_rules,public.triggered_alerts
FROM authenticated;
DO $guard$
DECLARE target regclass;
BEGIN
 FOR target IN SELECT name::regclass FROM (VALUES
  ('public.profiles'),('public.watchlists'),('public.watchlist_items'),
  ('public.portfolio_holdings'),('public.alert_rules'),('public.triggered_alerts')
 ) expected(name)
 LOOP
  IF has_table_privilege('authenticated',target,'MAINTAIN') THEN
   RAISE EXCEPTION 'MAINTAIN remains through another grant source on %. Transaction must be rolled back.',target;
  END IF;
 END LOOP;
END;
$guard$;
COMMIT;
