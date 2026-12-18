-- Only an explicit admin assignment may reactivate expired access.
-- Retain future deadlines. An assignment after expiry is open-ended, as for a new manual grant.
begin;
set local lock_timeout = '3s';
create or replace function public.admin_set_membership(target_user uuid, requested_plan text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  previous public.memberships%rowtype;
  acting_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  perform public.tradex_require_admin();
  if requested_plan is null or requested_plan not in ('free','plus','pro','elite') then
    raise exception 'Invalid membership plan' using errcode = '22023';
  end if;
  select * into previous from public.memberships where user_id = target_user for update;
  if not found then raise exception 'Membership not found' using errcode = 'P0002'; end if;
  if previous.plan = requested_plan and previous.status = 'active'
    and (previous.current_period_end is null or previous.current_period_end > now()) then return; end if;
  update public.memberships set plan = requested_plan, status = 'active',
    current_period_end = case when current_period_end <= now() then null else current_period_end end
  where user_id = target_user;
  insert into public.membership_audit_log(target_user_id, admin_email, previous_plan, new_plan)
  values (target_user, acting_email, previous.plan, requested_plan);
end;
$$;
revoke all on function public.admin_set_membership(uuid,text) from public, anon;
grant execute on function public.admin_set_membership(uuid,text) to authenticated;
commit;
