BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout='15s';
SET LOCAL lock_timeout='2s';
SET LOCAL search_path=pg_catalog;
WITH data AS (
SELECT 'public.ai_forecasts' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.ai_forecasts t
UNION ALL
SELECT 'public.ai_generation_claims' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.ai_generation_claims t
UNION ALL
SELECT 'public.ai_usage' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.ai_usage t
UNION ALL
SELECT 'public.alert_rules' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.alert_rules t
UNION ALL
SELECT 'public.daily_calls' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.daily_calls t
UNION ALL
SELECT 'public.editorial_entries' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.editorial_entries t
UNION ALL
SELECT 'public.membership_audit_log' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.membership_audit_log t
UNION ALL
SELECT 'public.membership_transactions' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.membership_transactions t
UNION ALL
SELECT 'public.memberships' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.memberships t
UNION ALL
SELECT 'public.portfolio_holdings' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.portfolio_holdings t
UNION ALL
SELECT 'public.profiles' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.profiles t
UNION ALL
SELECT 'public.support_messages' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.support_messages t
UNION ALL
SELECT 'public.support_tickets' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.support_tickets t
UNION ALL
SELECT 'public.tradex_admins' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.tradex_admins t
UNION ALL
SELECT 'public.tradex_login_deliveries' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.tradex_login_deliveries t
UNION ALL
SELECT 'public.tradex_login_events' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.tradex_login_events t
UNION ALL
SELECT 'public.triggered_alerts' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.triggered_alerts t
UNION ALL
SELECT 'public.user_roles' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.user_roles t
UNION ALL
SELECT 'public.watchlist_items' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.watchlist_items t
UNION ALL
SELECT 'public.watchlists' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM public.watchlists t
UNION ALL
SELECT 'auth.users' AS table_name,count(*) AS row_count,md5(coalesce(string_agg(md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text),'' ORDER BY md5((to_jsonb(t)-ARRAY['trusted_at','provenance_version','reservation_id','provider_model'])::text)),'')) AS fingerprint FROM auth.users t
) SELECT jsonb_agg(to_jsonb(d) ORDER BY table_name) AS tradex_hardening_data FROM data d;
ROLLBACK;
