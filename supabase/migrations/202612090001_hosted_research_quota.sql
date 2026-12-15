-- PREPARED ONLY. Separate database approval required. Depends on M1-M6.
-- Reuses M6 atomic admission/expiry/account locks. No new table, seed, price or allowance change.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

create function public.tradex_research_start(target_user uuid,reservation uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare j public.ai_forecast_reservations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'Research requires READ COMMITTED' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.ai.'||target_user::text,0));
 select * into j from public.ai_forecast_reservations where id=reservation and user_id=target_user for update;
 if not found or j.provider<>'openai' or j.provider_model not like 'research/v1/%' then return false;end if;
 if not public.tradex_ai_start(target_user,reservation,false) then return false;end if;
 -- Fixed server-side allowance for a bounded 210-second multi-agent attempt.
 update public.ai_forecast_reservations set expires_at=clock_timestamp()+interval '5 minutes' where id=reservation;
 return true;
end;$$;

create function public.tradex_research_complete(target_user uuid,reservation uuid,artifact_hash text) returns boolean
language plpgsql security definer set search_path='' as $$
declare j public.ai_forecast_reservations%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'Research requires READ COMMITTED' using errcode='40001';end if;
 if artifact_hash is null or artifact_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid artifact digest' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.ai.'||target_user::text,0));
 perform public.tradex_ai_expire(target_user);
 select * into j from public.ai_forecast_reservations where id=reservation and user_id=target_user for update;
 if not found or j.provider<>'openai' or j.provider_model not like 'research/v1/%' then return false;end if;
 if j.state='completed' then return j.result_hash=artifact_hash and j.forecast_id is null;end if;
 if j.state<>'started' then return false;end if;
 update public.ai_quota_accounts set reserved=reserved-1,consumed=consumed+1 where user_id=target_user and period_month=j.period_month;
 insert into public.ai_usage(user_id,provider,period_month,request_count) values(target_user,j.provider,j.period_month,1)
 on conflict(user_id,provider,period_month) do update set request_count=public.ai_usage.request_count+1;
 update public.ai_forecast_reservations set state='completed',outcome='success',finished_at=clock_timestamp(),result_hash=artifact_hash where id=reservation;
 -- Research artifacts stay in private account storage, never impersonate forecast-cache rows.
 return true;
end;$$;
revoke all on function public.tradex_research_start(uuid,uuid),public.tradex_research_complete(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.tradex_research_start(uuid,uuid),public.tradex_research_complete(uuid,uuid,text) to service_role;
commit;
