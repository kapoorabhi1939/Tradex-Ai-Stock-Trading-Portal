-- PREPARED SECURITY HARDENING ONLY. Do not apply remotely without separate approval.
-- Depends on all five installed TradeX migrations. No users, payments or delivery.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

create table public.ai_quota_accounts (
 user_id uuid not null references auth.users(id) on delete cascade,
 period_month date not null check (extract(day from period_month)=1),
 consumed integer not null default 0 check(consumed>=0),
 reserved integer not null default 0 check(reserved>=0),
 primary key(user_id,period_month)
);
create table public.ai_forecast_reservations (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 period_month date not null,
 provider text not null check(provider in ('openai','anthropic')),
 symbol text not null check(symbol ~ '^[A-Z0-9.-]{1,15}$'),
 provider_model text not null check(length(provider_model) between 1 and 160),
 snapshot_at timestamptz not null,
 state text not null check(state in ('reserved','started','completed','failed','expired')),
 outcome text check(outcome in ('success','confirmed_failure','unused','ambiguous')),
 created_at timestamptz not null default clock_timestamp(),
 started_at timestamptz,
 expires_at timestamptz not null,
 finished_at timestamptz,
 provider_receipt text,
 result_hash text,
 forecast_id uuid references public.ai_forecasts(id) on delete set null,
 unique(provider,provider_receipt),
 foreign key(user_id,period_month) references public.ai_quota_accounts(user_id,period_month)
);
create unique index ai_one_active_generation on public.ai_forecast_reservations(user_id,provider,symbol,snapshot_at,provider_model) where state in ('reserved','started');
create index ai_reservations_user_expiry on public.ai_forecast_reservations(user_id,expires_at) where state in ('reserved','started');
create table public.ai_security_policy (
 singleton boolean primary key default true check(singleton),
 development_project_ref text,
 allow_local_unlimited boolean not null default false,
 check(not allow_local_unlimited or (development_project_ref is not null and development_project_ref ~ '^[a-z]{20}$'))
);
insert into public.ai_security_policy(singleton) values(true);
alter table public.ai_forecasts add column trusted_at timestamptz,
 add column provenance_version integer not null default 0 check(provenance_version in (0,1)),
 add column reservation_id uuid references public.ai_forecast_reservations(id),
 add column provider_model text;
-- Legacy rows are retained for owned history, but never served as trusted results.
alter table public.ai_quota_accounts enable row level security;
alter table public.ai_forecast_reservations enable row level security;
alter table public.ai_security_policy enable row level security;
revoke all on public.ai_quota_accounts,public.ai_forecast_reservations,public.ai_security_policy from public,anon,authenticated,service_role;
grant select on public.ai_quota_accounts to authenticated;
create policy quota_owner_read on public.ai_quota_accounts for select to authenticated using(user_id=(select auth.uid()));
-- Policy is owner-only; worker functions read it under SECURITY DEFINER.

create function public.tradex_effective_plan(target_user uuid) returns text
language sql volatile security definer set search_path='' as $$
 select coalesce((select plan from public.memberships where user_id=target_user and status='active'
 and (current_period_end is null or current_period_end>clock_timestamp())),'free');
$$;
create function public.tradex_ai_allowance(target_user uuid) returns integer
language sql volatile security definer set search_path='' as $$
 select case public.tradex_effective_plan(target_user) when 'elite' then 100 when 'pro' then 40 when 'plus' then 10 else 2 end;
$$;
create function public.tradex_ai_ensure_account(target_user uuid,month_key date) returns void
language plpgsql security definer set search_path='' as $$
begin
 insert into public.ai_quota_accounts(user_id,period_month,consumed)
 select target_user,month_key,coalesce(sum(request_count),0)::integer from public.ai_usage
 where user_id=target_user and period_month=month_key on conflict do nothing;
end;$$;
create function public.tradex_ai_expire(target_user uuid) returns void
language plpgsql security definer set search_path='' as $$
declare j public.ai_forecast_reservations%rowtype;
begin
 -- Internal; caller holds the same account-wide lock as every mutation below.
 for j in select * from public.ai_forecast_reservations where user_id=target_user
 and state in ('reserved','started') and expires_at<=clock_timestamp() for update loop
  update public.ai_quota_accounts set reserved=reserved-1,consumed=consumed+case when j.state='started' then 1 else 0 end
  where user_id=j.user_id and period_month=j.period_month;
  if j.state='started' then
   insert into public.ai_usage(user_id,provider,period_month,request_count) values(j.user_id,j.provider,j.period_month,1)
   on conflict(user_id,provider,period_month) do update set request_count=public.ai_usage.request_count+1;
  end if;
  update public.ai_forecast_reservations set state='expired',outcome=case when j.state='started' then 'ambiguous' else 'unused' end,finished_at=clock_timestamp() where id=j.id;
 end loop;
end;$$;
create function public.tradex_valid_forecast(payload jsonb,expected_provider text,expected_snapshot timestamptz) returns boolean
language plpgsql stable set search_path='' as $$
declare h jsonb; item jsonb; field text; n numeric;
begin
 if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>65536 then return false;end if;
 if not(payload ?& array['provider','model','currentPrice','marketDataTimestamp','generatedAt','direction','confidence','sevenDay','thirtyDay','summary','bullFactors','bearFactors','risks','sources','researchPerformed']) then return false;end if;
 if payload->>'provider' is distinct from expected_provider or jsonb_typeof(payload->'direction')<>'string' or payload->>'direction' not in ('bullish','neutral','bearish')
 or jsonb_typeof(payload->'model')<>'string' or length(payload->>'model') not between 1 and 160
 or jsonb_typeof(payload->'summary')<>'string' or length(payload->>'summary') not between 1 and 700
 or jsonb_typeof(payload->'generatedAt')<>'string' or jsonb_typeof(payload->'marketDataTimestamp')<>'string'
 or jsonb_typeof(payload->'researchPerformed')<>'boolean'
 or jsonb_typeof(payload->'currentPrice')<>'number' or (payload->>'currentPrice')::numeric not between 0.000000001 and 1000000000
 or jsonb_typeof(payload->'confidence')<>'number' then return false;end if;
 n:=(payload->>'confidence')::numeric;if n<0 or n>100 or mod(n,1)<>0 then return false;end if;
 if (payload->>'marketDataTimestamp')::timestamptz is distinct from expected_snapshot or not isfinite((payload->>'generatedAt')::timestamptz) then return false;end if;
 foreach field in array array['sevenDay','thirtyDay'] loop
  h:=payload->field;if jsonb_typeof(h)<>'object' or not(h ?& array['low','target','high']) then return false;end if;
  if jsonb_typeof(h->'low')<>'number' or jsonb_typeof(h->'target')<>'number' or jsonb_typeof(h->'high')<>'number' then return false;end if;
  if (h->>'low')::numeric<=0 or (h->>'high')::numeric>1000000000 or (h->>'low')::numeric>(h->>'target')::numeric or (h->>'target')::numeric>(h->>'high')::numeric then return false;end if;
 end loop;
 foreach field in array array['bullFactors','bearFactors','risks'] loop
  h:=payload->field;if jsonb_typeof(h)<>'array' then return false;end if;
  if jsonb_array_length(h) not between 1 and 8 then return false;end if;
  for item in select value from jsonb_array_elements(h) loop
   if jsonb_typeof(item)<>'string' or length(item#>>'{}') not between 1 and 500 then return false;end if;
  end loop;
 end loop;
 h:=payload->'sources';if jsonb_typeof(h)<>'array' then return false;end if;
 if jsonb_array_length(h)>12 then return false;end if;
 for item in select value from jsonb_array_elements(h) loop
  if jsonb_typeof(item)<>'object' or coalesce(item->>'url','') !~ '^https?://' or length(coalesce(item->>'title','')) not between 1 and 240 then return false;end if;
 end loop;
 return true;
exception when others then return false;
end;$$;

create function public.tradex_ai_reserve(target_user uuid,request_id uuid,requested_symbol text,requested_provider text,requested_model text,snapshot_at timestamptz,development_override boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare month_key date; q public.ai_quota_accounts%rowtype;j public.ai_forecast_reservations%rowtype;f public.ai_forecasts%rowtype;unlimited boolean:=false;
begin
 if target_user is null or request_id is null or requested_symbol is null or upper(requested_symbol) !~ '^[A-Z0-9.-]{1,15}$' or requested_provider is null or requested_provider not in ('openai','anthropic') or requested_model is null or length(requested_model) not between 1 and 160 or snapshot_at is null or not isfinite(snapshot_at) or snapshot_at>clock_timestamp()+interval '5 minutes' then raise exception 'Invalid trusted generation request' using errcode='22023';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'AI/alert enforcement requires READ COMMITTED' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.ai.'||target_user::text,0));
 perform public.tradex_ai_expire(target_user);
 select * into j from public.ai_forecast_reservations where id=request_id;
 if found then
  if j.user_id<>target_user or j.provider<>requested_provider or j.symbol<>upper(requested_symbol) or j.provider_model<>requested_model or j.snapshot_at<>snapshot_at then raise exception 'Idempotency identity mismatch' using errcode='22023';end if;
  if j.state='completed' then
   select * into f from public.ai_forecasts where id=j.forecast_id and reservation_id=j.id and provenance_version=1 and expires_at>clock_timestamp() and expires_at<=trusted_at+interval '45 minutes';
   if found then return jsonb_build_object('status','cached','forecast',f.forecast);end if;
  end if;
  return jsonb_build_object('status',j.state,'reservationId',j.id);
 end if;
 select * into f from public.ai_forecasts where user_id=target_user and symbol=upper(requested_symbol) and provider=requested_provider and market_snapshot_at=snapshot_at
 and provider_model=requested_model and provenance_version=1 and trusted_at is not null and reservation_id is not null and expires_at>clock_timestamp() and expires_at<=trusted_at+interval '45 minutes';
 if found then return jsonb_build_object('status','cached','forecast',f.forecast);end if;
 if exists(select 1 from public.ai_forecast_reservations r where r.user_id=target_user and r.provider=requested_provider and r.symbol=upper(requested_symbol) and r.snapshot_at=tradex_ai_reserve.snapshot_at and r.provider_model=requested_model and r.state in ('reserved','started')) then return jsonb_build_object('status','busy');end if;
 if development_override then
  select allow_local_unlimited and development_project_ref is not null into unlimited from public.ai_security_policy where singleton;
  if not coalesce(unlimited,false) then return jsonb_build_object('status','configuration_error');end if;
 end if;
 month_key:=date_trunc('month',clock_timestamp() at time zone 'UTC')::date;
 perform public.tradex_ai_ensure_account(target_user,month_key);
 select * into q from public.ai_quota_accounts where user_id=target_user and period_month=month_key for update;
 if not unlimited and q.consumed+q.reserved>=public.tradex_ai_allowance(target_user) then return jsonb_build_object('status','quota_exhausted');end if;
 insert into public.ai_forecast_reservations(id,user_id,period_month,provider,symbol,provider_model,snapshot_at,state,expires_at)
 values(request_id,target_user,month_key,requested_provider,upper(requested_symbol),requested_model,snapshot_at,'reserved',clock_timestamp()+interval '90 seconds');
 update public.ai_quota_accounts set reserved=reserved+1 where user_id=target_user and period_month=month_key;
 return jsonb_build_object('status','reserved','reservationId',request_id,'unlimited',unlimited);
end;$$;

create function public.tradex_ai_start(target_user uuid,reservation uuid,development_override boolean default false) returns boolean
language plpgsql security definer set search_path='' as $$
declare j public.ai_forecast_reservations%rowtype;q public.ai_quota_accounts%rowtype;unlimited boolean:=false;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'AI/alert enforcement requires READ COMMITTED' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.ai.'||target_user::text,0));perform public.tradex_ai_expire(target_user);
 select * into j from public.ai_forecast_reservations where id=reservation and user_id=target_user for update;
 if not found or j.state<>'reserved' then return false;end if;
 if development_override then select allow_local_unlimited and development_project_ref is not null into unlimited from public.ai_security_policy where singleton;end if;
 select * into q from public.ai_quota_accounts where user_id=target_user and period_month=j.period_month for update;
 if j.period_month<>date_trunc('month',clock_timestamp() at time zone 'UTC')::date or (not coalesce(unlimited,false) and q.consumed+q.reserved>public.tradex_ai_allowance(target_user)) then
  update public.ai_forecast_reservations set state='failed',outcome='unused',finished_at=clock_timestamp() where id=reservation;
  update public.ai_quota_accounts set reserved=reserved-1 where user_id=target_user and period_month=j.period_month;return false;
 end if;
 update public.ai_forecast_reservations set state='started',started_at=clock_timestamp(),expires_at=clock_timestamp()+interval '3 minutes' where id=reservation;
 return true;
end;$$;

create function public.tradex_ai_complete(target_user uuid,reservation uuid,provider_receipt text,forecast_payload jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare j public.ai_forecast_reservations%rowtype;result_id uuid;finished_time timestamptz;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'AI/alert enforcement requires READ COMMITTED' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.ai.'||target_user::text,0));perform public.tradex_ai_expire(target_user);
 select * into j from public.ai_forecast_reservations where id=reservation and user_id=target_user for update;
 if not found then return false;end if;
 if j.state='completed' then return j.provider_receipt=tradex_ai_complete.provider_receipt and j.result_hash=encode(sha256(convert_to(forecast_payload::text,'UTF8')),'hex');end if;
 if j.state<>'started' then return false;end if;
 if provider_receipt is null or provider_receipt !~ '^[-A-Za-z0-9_.:]{1,200}$' or not public.tradex_valid_forecast(forecast_payload,j.provider,j.snapshot_at)
 or (forecast_payload->>'generatedAt')::timestamptz<j.started_at-interval '5 minutes' or (forecast_payload->>'generatedAt')::timestamptz>clock_timestamp()+interval '5 minutes' then raise exception 'Invalid trusted provider result' using errcode='22023';end if;
 finished_time:=clock_timestamp();
 insert into public.ai_forecasts(user_id,symbol,provider,market_snapshot_at,forecast,sources,expires_at,trusted_at,provenance_version,reservation_id,provider_model)
 values(j.user_id,j.symbol,j.provider,j.snapshot_at,forecast_payload,forecast_payload->'sources',finished_time+interval '45 minutes',finished_time,1,j.id,j.provider_model)
 on conflict(user_id,symbol,provider,market_snapshot_at) do update set forecast=excluded.forecast,sources=excluded.sources,expires_at=excluded.expires_at,trusted_at=excluded.trusted_at,provenance_version=1,reservation_id=excluded.reservation_id,provider_model=excluded.provider_model
 returning id into result_id;
 update public.ai_forecast_reservations set state='completed',outcome='success',finished_at=clock_timestamp(),provider_receipt=tradex_ai_complete.provider_receipt,result_hash=encode(sha256(convert_to(forecast_payload::text,'UTF8')),'hex'),forecast_id=result_id where id=j.id;
 update public.ai_quota_accounts set reserved=reserved-1,consumed=consumed+1 where user_id=j.user_id and period_month=j.period_month;
 insert into public.ai_usage(user_id,provider,period_month,request_count) values(j.user_id,j.provider,j.period_month,1)
 on conflict(user_id,provider,period_month) do update set request_count=public.ai_usage.request_count+1;
 return true;
end;$$;

create function public.tradex_ai_fail(target_user uuid,reservation uuid,disposition text) returns boolean
language plpgsql security definer set search_path='' as $$
declare j public.ai_forecast_reservations%rowtype;charge integer;
begin
 if disposition is null or disposition not in ('confirmed','ambiguous') then raise exception 'Invalid failure disposition' using errcode='22023';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'AI/alert enforcement requires READ COMMITTED' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.ai.'||target_user::text,0));perform public.tradex_ai_expire(target_user);
 select * into j from public.ai_forecast_reservations where id=reservation and user_id=target_user for update;
 if not found then return false;end if;
 if j.state not in ('reserved','started') then return true;end if;
 charge:=case when j.state='started' and disposition='ambiguous' then 1 else 0 end;
 update public.ai_forecast_reservations set state='failed',outcome=case when charge=1 then 'ambiguous' else 'confirmed_failure' end,finished_at=clock_timestamp() where id=j.id;
 update public.ai_quota_accounts set reserved=reserved-1,consumed=consumed+charge where user_id=j.user_id and period_month=j.period_month;
 if charge=1 then
  insert into public.ai_usage(user_id,provider,period_month,request_count) values(j.user_id,j.provider,j.period_month,1)
  on conflict(user_id,provider,period_month) do update set request_count=public.ai_usage.request_count+1;
 end if;
 return true;
end;$$;
create function public.tradex_ai_budget_status(target_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare month_key date;q public.ai_quota_accounts%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'AI/alert enforcement requires READ COMMITTED' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.ai.'||target_user::text,0));perform public.tradex_ai_expire(target_user);
 month_key:=date_trunc('month',clock_timestamp() at time zone 'UTC')::date;perform public.tradex_ai_ensure_account(target_user,month_key);
 select * into q from public.ai_quota_accounts where user_id=target_user and period_month=month_key;
 return jsonb_build_object('used',q.consumed,'reserved',q.reserved,'allowance',public.tradex_ai_allowance(target_user),'period',to_char(month_key,'YYYY-MM'));
end;$$;

create or replace function public.tradex_enforce_alert_limit() returns trigger
language plpgsql security definer set search_path='' as $$
declare plan_key text;limit_count integer;used_count integer;
begin
 if auth.uid() is not null and auth.uid()<>new.user_id then raise exception 'Alert ownership mismatch' using errcode='42501';end if;
 if current_setting('transaction_isolation')<>'read committed' then raise exception 'AI/alert enforcement requires READ COMMITTED' using errcode='40001';end if;
 perform pg_advisory_xact_lock(hashtextextended('tradex.alert.'||new.user_id::text,0));
 plan_key:=public.tradex_effective_plan(new.user_id);
 limit_count:=case plan_key when 'elite' then 250 when 'pro' then 100 when 'plus' then 20 else 5 end;
 select count(*) into used_count from public.alert_rules where user_id=new.user_id;
 if used_count>=limit_count then raise exception 'Alert limit reached for current membership' using errcode='P0001';end if;
 return new;
end;$$;

-- Reproduce prior separately journaled ACL corrections and retire unsafe legacy RPCs.
revoke truncate,references,trigger,maintain on public.profiles,public.watchlists,public.watchlist_items,public.portfolio_holdings,public.alert_rules,public.triggered_alerts,
 public.memberships,public.membership_transactions,public.ai_forecasts,public.ai_generation_claims,public.ai_usage,public.tradex_admins,public.membership_audit_log,
 public.user_roles,public.daily_calls,public.tradex_login_events,public.tradex_login_deliveries,public.editorial_entries,public.support_tickets,public.support_messages
 from public,anon,authenticated;
revoke all on function public.claim_ai_generation(text,text),public.release_ai_generation(text,text),public.record_ai_forecast(text,text,timestamptz,jsonb,jsonb,timestamptz) from public,anon,authenticated,service_role;
revoke all on function public.tradex_touch_updated_at(),public.tradex_seed_user(),public.tradex_require_admin(),public.tradex_enforce_alert_limit(),public.tradex_seed_role(),public.tradex_guard_daily_call_author(),public.tradex_editorial_identity() from public,anon,authenticated;
revoke all on function public.tradex_effective_plan(uuid),public.tradex_ai_allowance(uuid),public.tradex_ai_ensure_account(uuid,date),public.tradex_ai_expire(uuid),public.tradex_valid_forecast(jsonb,text,timestamptz),
 public.tradex_ai_reserve(uuid,uuid,text,text,text,timestamptz,boolean),public.tradex_ai_start(uuid,uuid,boolean),public.tradex_ai_complete(uuid,uuid,text,jsonb),public.tradex_ai_fail(uuid,uuid,text),public.tradex_ai_budget_status(uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.tradex_ai_reserve(uuid,uuid,text,text,text,timestamptz,boolean),public.tradex_ai_start(uuid,uuid,boolean),public.tradex_ai_complete(uuid,uuid,text,jsonb),public.tradex_ai_fail(uuid,uuid,text),public.tradex_ai_budget_status(uuid) to service_role;
-- Narrow creator defaults; implicit GLOBAL PUBLIC function EXECUTE still requires
-- explicit REVOKE on every new function. Do not change managed supabase_admin defaults.
alter default privileges for role postgres in schema public revoke all on tables from public,anon,authenticated;
alter default privileges for role postgres in schema public revoke all on functions from public,anon,authenticated;
commit;
