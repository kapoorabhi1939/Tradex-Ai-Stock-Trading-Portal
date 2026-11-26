BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH membership_checks AS (
 SELECT public.tradex_effective_plan(user_id) AS effective,
 CASE WHEN status='active' AND (current_period_end IS NULL OR current_period_end>clock_timestamp()) THEN plan ELSE 'free' END AS expected,
 public.tradex_ai_allowance(user_id) AS allowance
 FROM public.memberships
), expected_membership AS (
 SELECT *,CASE effective WHEN 'elite' THEN 100 WHEN 'pro' THEN 40 WHEN 'plus' THEN 10 ELSE 2 END AS expected_allowance FROM membership_checks
)
SELECT jsonb_build_object(
 'read_only',current_setting('transaction_read_only'),
 'existing_membership_policy_pass',(SELECT coalesce(bool_and(effective=expected AND allowance=expected_allowance),true) FROM expected_membership),
 'no_runtime_quota_accounts_pass',(SELECT count(*)=0 FROM public.ai_quota_accounts),
 'no_runtime_reservations_pass',(SELECT count(*)=0 FROM public.ai_forecast_reservations),
 'policy_default_off_pass',(SELECT count(*)=1 AND bool_and(NOT allow_local_unlimited AND development_project_ref IS NULL) FROM public.ai_security_policy),
 'no_legacy_forecasts_trusted_pass',(SELECT count(*)=0 FROM public.ai_forecasts WHERE trusted_at IS NOT NULL OR provenance_version<>0 OR reservation_id IS NOT NULL OR provider_model IS NOT NULL),
 'notification_outbox_empty_pass',(SELECT (SELECT count(*) FROM public.tradex_login_events)=0 AND (SELECT count(*) FROM public.tradex_login_deliveries)=0),
 'no_payment_records_pass',(SELECT count(*)=0 FROM public.membership_transactions)
) AS tradex_hardening_invariants;
ROLLBACK;
