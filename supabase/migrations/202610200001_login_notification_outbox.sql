-- PREPARED ONLY. Do not apply to any existing Supabase project without separate approval.
-- No changes to auth users, profiles, memberships, roles, payments, or existing policies.
begin;
create table public.tradex_login_events (
  event_key text primary key check (event_key ~ '^[0-9a-f]{64}$'),
  actor_hash text not null check (actor_hash ~ '^[0-9a-f]{64}$'),
  occurred_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index tradex_login_events_actor_time on public.tradex_login_events(actor_hash, created_at desc);
create table public.tradex_login_deliveries (
  id uuid primary key default gen_random_uuid(),
  event_key text not null references public.tradex_login_events(event_key) on delete cascade,
  channel text not null check (channel in ('email','whatsapp')),
  state text not null default 'pending' check (state in ('pending','processing','submitted','failed')),
  attempts integer not null default 0 check (attempts between 0 and 3),
  next_attempt_at timestamptz not null default now(),
  lease_token uuid,
  lease_until timestamptz,
  provider_id text check (length(provider_id)<=200),
  error_code text check (error_code in ('provider_rejected','provider_unavailable','ambiguous_result','invalid_response')),
  unique(event_key,channel)
);
alter table public.tradex_login_events enable row level security;
alter table public.tradex_login_deliveries enable row level security;
revoke all on public.tradex_login_events,public.tradex_login_deliveries from public,anon,authenticated;
grant select,insert,update,delete on public.tradex_login_events,public.tradex_login_deliveries to service_role;

create function public.tradex_enqueue_login_notification(p_key text,p_actor text,p_time timestamptz)
returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  if p_key !~ '^[0-9a-f]{64}$' or p_actor !~ '^[0-9a-f]{64}$' or p_time is null
    or p_time < now()-interval '5 minutes' or p_time > now()+interval '1 minute' then
    return false;
  end if;
  -- Durable per-actor throttle serializes simultaneous callbacks across all app instances.
  perform pg_advisory_xact_lock(hashtextextended(p_actor,0));
  if exists(select 1 from public.tradex_login_events where event_key=p_key)
    or exists(select 1 from public.tradex_login_events where actor_hash=p_actor and created_at>now()-interval '5 minutes') then
    return false;
  end if;
  insert into public.tradex_login_events(event_key,actor_hash,occurred_at) values(p_key,p_actor,p_time);
  insert into public.tradex_login_deliveries(event_key,channel) values(p_key,'email'),(p_key,'whatsapp');
  return true;
end;
$$;

create function public.tradex_claim_login_notifications(p_channels text[])
returns table(id uuid,lease_token uuid,event_key text,actor_hash text,occurred_at timestamptz,channel text)
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  -- Do not replay old events after the provider's idempotency retention period.
  update public.tradex_login_deliveries d set state='failed',error_code='ambiguous_result'
    from public.tradex_login_events e
    where d.event_key=e.event_key and d.state in ('pending','processing') and e.occurred_at<now()-interval '23 hours';
  -- A worker crash after a WhatsApp request is ambiguous; never auto-replay it.
  update public.tradex_login_deliveries d set state='failed',error_code='ambiguous_result'
    where d.channel='whatsapp' and d.state='processing' and d.lease_until<=now();
  update public.tradex_login_deliveries d set state='failed',error_code='provider_unavailable'
    where d.state='processing' and d.lease_until<=now() and d.attempts>=3;
  return query
    with candidates as (
      select d.id from public.tradex_login_deliveries d
      where d.channel=any(p_channels) and d.attempts<3 and d.next_attempt_at<=now()
        and (d.state='pending' or (d.state='processing' and d.channel='email' and d.lease_until<=now()))
      order by d.next_attempt_at,d.id limit 10 for update skip locked
    ), leased as (
      update public.tradex_login_deliveries d set state='processing',attempts=d.attempts+1,
        lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes'
      from candidates c where d.id=c.id returning d.*
    )
    select l.id,l.lease_token,l.event_key,e.actor_hash,e.occurred_at,l.channel
      from leased l join public.tradex_login_events e on e.event_key=l.event_key;
end;
$$;

create function public.tradex_finish_login_notification(p_id uuid,p_lease uuid,p_result text,p_provider text,p_error text)
returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
declare changed integer;
begin
  if p_result not in ('submitted','retry','failed') or (p_result='submitted' and (p_provider is null or length(p_provider)=0)) then return false; end if;
  update public.tradex_login_deliveries d set
    state=case when p_result='retry' and d.attempts<3 then 'pending' when p_result='retry' then 'failed' else p_result end,
    provider_id=case when p_result='submitted' then p_provider else null end,
    error_code=p_error,
    next_attempt_at=now()+make_interval(secs=>60*power(2,d.attempts)::integer),
    lease_token=null,lease_until=null
    where d.id=p_id and d.lease_token=p_lease and d.state='processing' and d.lease_until>now();
  get diagnostics changed=row_count;
  return changed=1;
end;
$$;
revoke all on function public.tradex_enqueue_login_notification(text,text,timestamptz) from public,anon,authenticated;
revoke all on function public.tradex_claim_login_notifications(text[]) from public,anon,authenticated;
revoke all on function public.tradex_finish_login_notification(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.tradex_enqueue_login_notification(text,text,timestamptz) to service_role;
grant execute on function public.tradex_claim_login_notifications(text[]) to service_role;
grant execute on function public.tradex_finish_login_notification(uuid,uuid,text,text,text) to service_role;
commit;