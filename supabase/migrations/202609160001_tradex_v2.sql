-- Tradex V2 memberships, AI forecast cache, usage metering and live admin RPCs.
-- Apply after 202609100001_tradex_mvp.sql.
begin;

create table public.memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','plus','pro','elite')),
  status text not null default 'active' check (status in ('active','past_due','canceled')),
  started_at timestamptz not null default now(),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.membership_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('free','plus','pro','elite')),
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD' check (currency = 'USD'),
  status text not null check (status in ('pending','succeeded','failed','refunded')),
  provider text not null check (char_length(provider) between 1 and 40),
  provider_reference text,
  transaction_type text not null default 'membership' check (char_length(transaction_type) between 1 and 40),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  unique(provider, provider_reference)
);

create table public.ai_forecasts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9.-]{1,15}$'),
  provider text not null check (provider in ('openai','anthropic')),
  market_snapshot_at timestamptz not null,
  forecast jsonb not null check (jsonb_typeof(forecast) = 'object'),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique(user_id, symbol, provider, market_snapshot_at),
  check (expires_at > created_at)
);

create table public.ai_generation_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9.-]{1,15}$'),
  provider text not null check (provider in ('openai','anthropic')),
  claimed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key(user_id, symbol, provider),
  check (expires_at > claimed_at)
);
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('openai','anthropic')),
  period_month date not null check (period_month = date_trunc('month', period_month)::date),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now(),
  primary key(user_id, provider, period_month)
);

-- This allowlist is intentionally database-owned. Seed the same authorized email
-- configured in TRADEX_ADMIN_EMAILS through the private SQL editor after migration.
create table public.tradex_admins (
  email text primary key check (email = lower(email) and email ~ '^[^@]+@[^@]+\.[^@]+$'),
  created_at timestamptz not null default now()
);

create table public.membership_audit_log (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references auth.users(id) on delete cascade,
  admin_email text not null,
  previous_plan text not null check (previous_plan in ('free','plus','pro','elite')),
  new_plan text not null check (new_plan in ('free','plus','pro','elite')),
  created_at timestamptz not null default now()
);

create index membership_transactions_user_time on public.membership_transactions(user_id, created_at desc);
create index membership_transactions_status_time on public.membership_transactions(status, created_at desc);
create index ai_forecasts_user_symbol on public.ai_forecasts(user_id, symbol, expires_at desc);
create index ai_usage_period on public.ai_usage(period_month);
create index membership_audit_target_time on public.membership_audit_log(target_user_id, created_at desc);

create trigger memberships_updated before update on public.memberships
for each row execute function public.tradex_touch_updated_at();

create function public.tradex_enforce_alert_limit() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  current_plan text;
  plan_limit integer;
  current_count integer;
begin
  select plan into current_plan from public.memberships
  where user_id = new.user_id and status = 'active';
  plan_limit := case current_plan when 'elite' then 250 when 'pro' then 100 when 'plus' then 20 else 5 end;
  select count(*) into current_count from public.alert_rules where user_id = new.user_id;
  if current_count >= plan_limit then
    raise exception 'Alert limit reached for current membership' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger alert_membership_limit
before insert on public.alert_rules
for each row execute function public.tradex_enforce_alert_limit();
create function public.tradex_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.tradex_admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create function public.tradex_require_admin() returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.tradex_is_admin() then
    raise exception 'Tradex admin authorization required' using errcode = '42501';
  end if;
end;
$$;

create function public.tradex_seed_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  insert into public.memberships(user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger tradex_user_created
after insert on auth.users
for each row execute function public.tradex_seed_user();

insert into public.memberships(user_id, plan, status)
select id, 'free', 'active' from auth.users
on conflict (user_id) do nothing;

create function public.ensure_free_membership() returns text
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  insert into public.memberships(user_id, plan, status)
  values (current_user_id, 'free', 'active')
  on conflict (user_id) do nothing;
  return (select plan from public.memberships where user_id = current_user_id);
end;
$$;

create function public.claim_ai_generation(requested_symbol text, requested_provider text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  claimed uuid;
begin
  if current_user_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if upper(requested_symbol) !~ '^[A-Z0-9.-]{1,15}$' or requested_provider not in ('openai','anthropic') then
    raise exception 'Invalid generation claim' using errcode = '22023';
  end if;
  insert into public.ai_generation_claims(user_id, symbol, provider, expires_at)
  values (current_user_id, upper(requested_symbol), requested_provider, now() + interval '2 minutes')
  on conflict (user_id, symbol, provider) do update
    set claimed_at = now(), expires_at = now() + interval '2 minutes'
    where public.ai_generation_claims.expires_at <= now()
  returning user_id into claimed;
  return claimed is not null;
end;
$$;

create function public.release_ai_generation(requested_symbol text, requested_provider text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.ai_generation_claims
  where user_id = auth.uid() and symbol = upper(requested_symbol) and provider = requested_provider;
end;
$$;
create function public.record_ai_forecast(
  requested_symbol text,
  requested_provider text,
  snapshot_at timestamptz,
  forecast_payload jsonb,
  source_payload jsonb,
  valid_until timestamptz
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_plan text;
  allowance integer;
  current_usage integer;
  result_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if upper(requested_symbol) !~ '^[A-Z0-9.-]{1,15}$'
     or requested_provider not in ('openai','anthropic')
     or jsonb_typeof(forecast_payload) <> 'object'
     or jsonb_typeof(source_payload) <> 'array'
     or valid_until <= now() then
    raise exception 'Invalid forecast payload' using errcode = '22023';
  end if;

  select id into result_id from public.ai_forecasts
  where user_id = current_user_id
    and symbol = upper(requested_symbol)
    and provider = requested_provider
    and market_snapshot_at = snapshot_at;
  if result_id is not null then
    update public.ai_forecasts
      set forecast = forecast_payload, sources = source_payload, expires_at = valid_until
      where id = result_id;
    delete from public.ai_generation_claims
  where user_id = current_user_id and symbol = upper(requested_symbol) and provider = requested_provider;
  return result_id;
  end if;

  select plan into current_plan from public.memberships where user_id = current_user_id and status = 'active';
  allowance := case current_plan when 'elite' then 100 when 'pro' then 40 when 'plus' then 10 else 2 end;

  select coalesce(sum(request_count), 0) into current_usage from public.ai_usage
  where user_id = current_user_id and period_month = date_trunc('month', now())::date;
  if coalesce(current_usage, 0) >= allowance then
    raise exception 'Monthly AI forecast allowance reached' using errcode = 'P0001';
  end if;

  insert into public.ai_forecasts(user_id, symbol, provider, market_snapshot_at, forecast, sources, expires_at)
  values (current_user_id, upper(requested_symbol), requested_provider, snapshot_at, forecast_payload, source_payload, valid_until)
  returning id into result_id;

  insert into public.ai_usage(user_id, provider, period_month, request_count)
  values (current_user_id, requested_provider, date_trunc('month', now())::date, 1)
  on conflict (user_id, provider, period_month) do update
    set request_count = public.ai_usage.request_count + 1, updated_at = now();
  delete from public.ai_generation_claims
  where user_id = current_user_id and symbol = upper(requested_symbol) and provider = requested_provider;
  return result_id;
end;
$$;

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.tradex_require_admin();
  return jsonb_build_object(
    'totalUsers', (select count(*) from auth.users),
    'newUsers30Days', (select count(*) from auth.users where created_at >= now() - interval '30 days'),
    'activeMemberships', (select count(*) from public.memberships where status = 'active'),
    'canceledMemberships', (select count(*) from public.memberships where status = 'canceled'),
    'pastDueMemberships', (select count(*) from public.memberships where status = 'past_due'),
    'expiredMemberships', (select count(*) from public.memberships where current_period_end is not null and current_period_end < now()),
    'freeUsers', (select count(*) from public.memberships where plan = 'free'),
    'plusUsers', (select count(*) from public.memberships where plan = 'plus'),
    'proUsers', (select count(*) from public.memberships where plan = 'pro'),
    'eliteUsers', (select count(*) from public.memberships where plan = 'elite'),
    'successfulTransactions', (select count(*) from public.membership_transactions where status = 'succeeded'),
    'recognizedRevenueCents', (select coalesce(sum(amount_cents), 0) from public.membership_transactions where status = 'succeeded'),
    'watchlistEntries', (select count(*) from public.watchlist_items),
    'portfolioHoldings', (select count(*) from public.portfolio_holdings),
    'activeAlerts', (select count(*) from public.alert_rules where enabled),
    'aiForecastsGenerated', (select count(*) from public.ai_forecasts),
    'openAIForecasts', (select count(*) from public.ai_forecasts where provider = 'openai'),
    'anthropicForecasts', (select count(*) from public.ai_forecasts where provider = 'anthropic'),
    'aiRequestsThisMonth', (select coalesce(sum(request_count), 0) from public.ai_usage where period_month = date_trunc('month', now())::date),
    'activeForecastCacheEntries', (select count(*) from public.ai_forecasts where expires_at > now())
  );
end;
$$;

create function public.admin_users()
returns table(
  user_id uuid,
  email text,
  display_name text,
  created_at timestamptz,
  plan text,
  membership_status text,
  watchlist_items bigint,
  holdings bigint,
  alerts bigint,
  ai_requests bigint
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.tradex_require_admin();
  return query
  select u.id, u.email::text, coalesce(p.display_name, ''), u.created_at,
    coalesce(m.plan, 'free'), coalesce(m.status, 'active'),
    (select count(*) from public.watchlist_items w where w.user_id = u.id),
    (select count(*) from public.portfolio_holdings h where h.user_id = u.id),
    (select count(*) from public.alert_rules a where a.user_id = u.id),
    (select coalesce(sum(x.request_count), 0) from public.ai_usage x where x.user_id = u.id)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.memberships m on m.user_id = u.id
  order by u.created_at desc;
end;
$$;

create function public.admin_memberships()
returns table(
  user_id uuid,
  email text,
  plan text,
  status text,
  started_at timestamptz,
  current_period_end timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.tradex_require_admin();
  return query
  select m.user_id, u.email::text, m.plan, m.status, m.started_at, m.current_period_end
  from public.memberships m join auth.users u on u.id = m.user_id
  order by m.started_at desc;
end;
$$;
create function public.admin_membership_transactions()
returns table(
  id uuid,
  user_id uuid,
  email text,
  plan text,
  amount_cents integer,
  currency text,
  status text,
  provider text,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.tradex_require_admin();
  return query
  select t.id, t.user_id, u.email::text, t.plan, t.amount_cents, t.currency, t.status, t.provider, t.created_at
  from public.membership_transactions t join auth.users u on u.id = t.user_id
  order by t.created_at desc limit 250;
end;
$$;

create function public.admin_ai_status() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.tradex_require_admin();
  return jsonb_build_object(
    'requestsThisMonth', (select coalesce(sum(request_count), 0) from public.ai_usage where period_month = date_trunc('month', now())::date),
    'openAIRequestsThisMonth', (select coalesce(sum(request_count), 0) from public.ai_usage where provider = 'openai' and period_month = date_trunc('month', now())::date),
    'anthropicRequestsThisMonth', (select coalesce(sum(request_count), 0) from public.ai_usage where provider = 'anthropic' and period_month = date_trunc('month', now())::date),
    'usersWithUsageThisMonth', (select count(distinct user_id) from public.ai_usage where period_month = date_trunc('month', now())::date and request_count > 0),
    'cachedForecasts', (select count(*) from public.ai_forecasts),
    'activeCachedForecasts', (select count(*) from public.ai_forecasts where expires_at > now()),
    'openAICacheEntries', (select count(*) from public.ai_forecasts where provider = 'openai'),
    'anthropicCacheEntries', (select count(*) from public.ai_forecasts where provider = 'anthropic')
  );
end;
$$;

create function public.admin_analytics() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.tradex_require_admin();
  return jsonb_build_object(
    'usersLast30Days', (select count(*) from auth.users where created_at >= now() - interval '30 days'),
    'watchlistItems', (select count(*) from public.watchlist_items),
    'portfolioHoldings', (select count(*) from public.portfolio_holdings),
    'activeAlerts', (select count(*) from public.alert_rules where enabled),
    'triggeredAlerts', (select count(*) from public.triggered_alerts)
  );
end;
$$;

create function public.admin_set_membership(target_user uuid, requested_plan text) returns void
language plpgsql security definer set search_path = ''
as $$
declare previous text;
declare acting_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  perform public.tradex_require_admin();
  if requested_plan not in ('free','plus','pro','elite') then
    raise exception 'Invalid membership plan' using errcode = '22023';
  end if;
  select plan into previous from public.memberships where user_id = target_user for update;
  if previous is null then raise exception 'Membership not found' using errcode = 'P0002'; end if;
  if previous = requested_plan then return; end if;
  update public.memberships set plan = requested_plan, status = 'active' where user_id = target_user;
  insert into public.membership_audit_log(target_user_id, admin_email, previous_plan, new_plan)
  values (target_user, acting_email, previous, requested_plan);
end;
$$;

alter table public.memberships enable row level security;
alter table public.membership_transactions enable row level security;
alter table public.ai_forecasts enable row level security;
alter table public.ai_usage enable row level security;
alter table public.ai_generation_claims enable row level security;
alter table public.tradex_admins enable row level security;
alter table public.membership_audit_log enable row level security;

create policy memberships_owner_read on public.memberships for select to authenticated using ((select auth.uid()) = user_id);
create policy transactions_owner_read on public.membership_transactions for select to authenticated using ((select auth.uid()) = user_id);
create policy forecasts_owner_read on public.ai_forecasts for select to authenticated using ((select auth.uid()) = user_id);
create policy usage_owner_read on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.memberships, public.membership_transactions, public.ai_forecasts, public.ai_usage, public.ai_generation_claims, public.tradex_admins, public.membership_audit_log from anon, authenticated;
grant select on public.memberships, public.membership_transactions, public.ai_forecasts, public.ai_usage to authenticated;

revoke all on function public.tradex_is_admin(), public.tradex_require_admin(), public.ensure_free_membership(), public.claim_ai_generation(text,text), public.release_ai_generation(text,text), public.record_ai_forecast(text,text,timestamptz,jsonb,jsonb,timestamptz), public.admin_overview(), public.admin_users(), public.admin_memberships(), public.admin_membership_transactions(), public.admin_ai_status(), public.admin_analytics(), public.admin_set_membership(uuid,text) from public, anon;
grant execute on function public.tradex_is_admin(), public.ensure_free_membership(), public.claim_ai_generation(text,text), public.release_ai_generation(text,text), public.record_ai_forecast(text,text,timestamptz,jsonb,jsonb,timestamptz), public.admin_overview(), public.admin_users(), public.admin_memberships(), public.admin_membership_transactions(), public.admin_ai_status(), public.admin_analytics(), public.admin_set_membership(uuid,text) to authenticated;

commit;
