-- Local implementation phase. Apply after the two existing Tradex migrations.
begin;

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Preserve existing database-authorized admins; never trust signup metadata.
insert into public.user_roles(user_id, role)
select u.id, case when exists (
  select 1 from public.tradex_admins a where a.email = lower(u.email)
) then 'admin' else 'user' end from auth.users u;

create function public.tradex_seed_role() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.user_roles(user_id, role) values (new.id, 'user');
  return new;
end;
$$;
create trigger tradex_role_created after insert on auth.users
for each row execute function public.tradex_seed_role();
create trigger user_roles_updated before update on public.user_roles
for each row execute function public.tradex_touch_updated_at();

-- Existing live-admin RPCs reuse this predicate, now based on immutable user IDs.
create or replace function public.tradex_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;
alter table public.user_roles enable row level security;
revoke all on public.user_roles from public, anon, authenticated;
grant select on public.user_roles to authenticated;
create policy own_role_read on public.user_roles for select to authenticated
using (user_id = (select auth.uid()));
revoke all on function public.tradex_seed_role() from public, anon, authenticated;

create table public.daily_calls (
  id uuid primary key default gen_random_uuid(),
  symbol text not null check (symbol ~ '^[A-Z][A-Z0-9.-]{0,14}$'),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  direction text not null check (direction in ('long','short')),
  entry_price_low numeric(18,6) not null check (entry_price_low > 0 and entry_price_low <= 1000000),
  entry_price_high numeric(18,6) not null check (entry_price_high > 0 and entry_price_high <= 1000000),
  target_price numeric(18,6) not null check (target_price > 0 and target_price <= 1000000),
  secondary_target_price numeric(18,6) check (secondary_target_price > 0 and secondary_target_price <= 1000000),
  stop_loss numeric(18,6) not null check (stop_loss > 0 and stop_loss <= 1000000),
  confidence integer check (confidence between 0 and 100),
  notes text not null default '' check (char_length(notes) <= 5000),
  status text not null default 'active' check (status in ('active','target_hit','stop_loss_hit','closed','expired')),
  published boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (entry_price_low <= entry_price_high),
  check (
    (direction = 'long' and target_price > entry_price_high and stop_loss < entry_price_low
      and (secondary_target_price is null or secondary_target_price > target_price)) or
    (direction = 'short' and target_price < entry_price_low and stop_loss > entry_price_high
      and (secondary_target_price is null or secondary_target_price < target_price))
  )
);
create index daily_calls_published_time on public.daily_calls(published, created_at desc);
create function public.tradex_guard_daily_call_author() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  elsif new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at
     or new.id is distinct from old.id then
    raise exception 'Daily call identity cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger daily_calls_author before insert or update on public.daily_calls
for each row execute function public.tradex_guard_daily_call_author();
create trigger daily_calls_updated before update on public.daily_calls
for each row execute function public.tradex_touch_updated_at();

alter table public.daily_calls enable row level security;
revoke all on public.daily_calls from public, anon, authenticated;
grant select, insert, update, delete on public.daily_calls to authenticated;
create policy published_calls_read on public.daily_calls for select to authenticated
using (published or (select public.tradex_is_admin()));
create policy admin_calls_insert on public.daily_calls for insert to authenticated
with check ((select public.tradex_is_admin()) and created_by = (select auth.uid()));
create policy admin_calls_update on public.daily_calls for update to authenticated
using ((select public.tradex_is_admin())) with check ((select public.tradex_is_admin()));
create policy admin_calls_delete on public.daily_calls for delete to authenticated
using ((select public.tradex_is_admin()));
revoke all on function public.tradex_guard_daily_call_author() from public, anon, authenticated;
commit;
