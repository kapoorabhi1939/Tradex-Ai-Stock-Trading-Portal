-- PROPOSED ONLY — requires explicit Dev-only approval before execution.
-- Scope M2-P1: remove client/PUBLIC EXECUTE on three internal helpers ONLY.
-- Normal authenticated RPCs and the database owner's nested/trigger calls remain available.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='15s';
REVOKE EXECUTE ON FUNCTION
 public.tradex_enforce_alert_limit(),public.tradex_seed_user(),public.tradex_require_admin()
FROM PUBLIC,anon,authenticated;
DO $guard$
DECLARE target regprocedure;
BEGIN
 FOR target IN SELECT signature::regprocedure FROM (VALUES
  ('public.tradex_enforce_alert_limit()'),('public.tradex_seed_user()'),('public.tradex_require_admin()')
 ) expected(signature)
 LOOP
  IF has_function_privilege('anon',target,'EXECUTE') OR has_function_privilege('authenticated',target,'EXECUTE') THEN
   RAISE EXCEPTION 'Client EXECUTE remains through another grant source on %. Transaction must be rolled back.',target;
  END IF;
 END LOOP;
END;
$guard$;
COMMIT;
