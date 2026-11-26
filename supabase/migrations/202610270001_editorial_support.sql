-- PREPARED ONLY. Apply after approval to a separate development project.
-- Depends on MVP, V2 and 202610070001_admin_roles_daily_calls.sql. No seed records.
begin;
create table public.editorial_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('insight','recommendation','mover')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  body text not null check (char_length(btrim(body)) between 10 and 8000),
  symbol text not null default '' check (symbol = '' or symbol ~ '^[A-Z][A-Z0-9.-]{0,14}$'),
  category text not null check (char_length(btrim(category)) between 1 and 60),
  outlook text not null default 'neutral' check (outlook in ('bullish','neutral','bearish')),
  risk text not null default 'Moderate' check (risk in ('Low','Moderate','High')),
  rank integer not null default 0 check (rank between 0 and 99999),
  published boolean not null default false,
  premium boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (kind = 'insight' or symbol <> '')
);
create index editorial_kind_rank on public.editorial_entries(kind,published,rank,created_at desc);
create function public.tradex_editorial_identity() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.created_by := auth.uid(); new.created_at := now();
  elsif new.id is distinct from old.id or new.kind is distinct from old.kind or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'Content identity cannot be changed' using errcode='42501';
  end if;
  return new;
end; $$;
create trigger editorial_identity before insert or update on public.editorial_entries for each row execute function public.tradex_editorial_identity();
create trigger editorial_updated before update on public.editorial_entries for each row execute function public.tradex_touch_updated_at();
alter table public.editorial_entries enable row level security;
revoke all on public.editorial_entries from public,anon,authenticated;
grant select,insert,update,delete on public.editorial_entries to authenticated;
create policy editorial_read on public.editorial_entries for select to authenticated using (
  (select public.tradex_is_admin()) or (published and (not premium or exists (
    select 1 from public.memberships m where m.user_id=(select auth.uid()) and m.status='active' and m.plan in ('plus','pro','elite') and (m.current_period_end is null or m.current_period_end > now())
  )))
);
create policy editorial_insert on public.editorial_entries for insert to authenticated with check ((select public.tradex_is_admin()) and created_by=(select auth.uid()));
create policy editorial_update on public.editorial_entries for update to authenticated using ((select public.tradex_is_admin())) with check ((select public.tradex_is_admin()));
create policy editorial_delete on public.editorial_entries for delete to authenticated using ((select public.tradex_is_admin()));
revoke all on function public.tradex_editorial_identity() from public,anon,authenticated;

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 3 and 120),
  category text not null check (category in ('Account','Research','Plans','Technical')),
  status text not null default 'open' check (status in ('open','waiting','resolved')),
  priority text not null default 'Normal' check (priority in ('Low','Normal','High')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.support_messages (
  id uuid primary key default gen_random_uuid(), ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid not null references auth.users(id), author_role text not null check (author_role in ('member','admin')),
  body text not null check (char_length(btrim(body)) between 2 and 3000), created_at timestamptz not null default now()
);
create index support_owner_created on public.support_tickets(owner_id,created_at desc);
create index support_queue on public.support_tickets(status,created_at desc);
create index support_messages_ticket on public.support_messages(ticket_id,created_at);
create trigger support_updated before update on public.support_tickets for each row execute function public.tradex_touch_updated_at();
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets,public.support_messages from public,anon,authenticated;
grant select on public.support_tickets,public.support_messages to authenticated;
create policy ticket_read on public.support_tickets for select to authenticated using (owner_id=(select auth.uid()) or (select public.tradex_is_admin()));
create policy message_read on public.support_messages for select to authenticated using (exists (select 1 from public.support_tickets t where t.id=ticket_id and (t.owner_id=(select auth.uid()) or (select public.tradex_is_admin()))));

create function public.tradex_create_support_ticket(requested_subject text, requested_category text, requested_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); ticket uuid;
begin
  if actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if char_length(btrim(requested_body)) not between 10 and 3000 or requested_body is null then raise exception 'Invalid description'; end if;
  insert into public.support_tickets(owner_id,subject,category) values(actor,btrim(requested_subject),requested_category) returning id into ticket;
  insert into public.support_messages(ticket_id,author_id,author_role,body) values(ticket,actor,'member',btrim(requested_body));
  return ticket;
end; $$;
create function public.tradex_reply_support_ticket(requested_ticket uuid, requested_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); ticket_owner uuid; admin_access boolean; message_id uuid;
begin
  if actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
  admin_access := public.tradex_is_admin();
  select owner_id into ticket_owner from public.support_tickets where id=requested_ticket for update;
  if ticket_owner is null or (ticket_owner <> actor and not admin_access) then raise exception 'Ticket unavailable' using errcode='42501'; end if;
  insert into public.support_messages(ticket_id,author_id,author_role,body) values(requested_ticket,actor,case when admin_access then 'admin' else 'member' end,btrim(requested_body)) returning id into message_id;
  update public.support_tickets set status=case when admin_access then 'waiting' else 'open' end where id=requested_ticket;
  return message_id;
end; $$;
create function public.tradex_update_support_ticket(requested_ticket uuid, requested_status text, requested_priority text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.tradex_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  update public.support_tickets set status=requested_status,priority=requested_priority where id=requested_ticket;
  if not found then raise exception 'Ticket unavailable'; end if;
  return requested_ticket;
end; $$;
revoke all on function public.tradex_create_support_ticket(text,text,text), public.tradex_reply_support_ticket(uuid,text), public.tradex_update_support_ticket(uuid,text,text) from public,anon,authenticated;
grant execute on function public.tradex_create_support_ticket(text,text,text), public.tradex_reply_support_ticket(uuid,text), public.tradex_update_support_ticket(uuid,text,text) to authenticated;

-- Admin-only redacted operational history. No service key or hashed identity in the UI.
create function public.tradex_login_notification_history() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not public.tradex_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  select coalesce(jsonb_agg(row_to_json(r)), '[]'::jsonb) into result from (
    select e.occurred_at,
      coalesce((select d.state from public.tradex_login_deliveries d where d.event_key=e.event_key and d.channel='email'),'not configured') as email_state,
      coalesce((select d.state from public.tradex_login_deliveries d where d.event_key=e.event_key and d.channel='whatsapp'),'not configured') as whatsapp_state
    from public.tradex_login_events e order by e.occurred_at desc limit 50
  ) r;
  return result;
end; $$;
revoke all on function public.tradex_login_notification_history() from public,anon,authenticated;
grant execute on function public.tradex_login_notification_history() to authenticated;

commit;
