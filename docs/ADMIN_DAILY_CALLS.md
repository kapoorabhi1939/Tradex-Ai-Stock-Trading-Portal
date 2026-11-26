# Admin foundation and Daily Calls (local implementation)

This work is local only. No GitHub push, hosted environment change or deployment is required.

## Database setup

Apply migrations in order to a **development Supabase project**:

1. 202609100001_tradex_mvp.sql
2. 202609160001_tradex_v2.sql
3. 202610070001_admin_roles_daily_calls.sql

Do not apply the new migration to a database shared by the live app while this task is local only. If local and Production share Supabase, create/use a separate development project before authenticated live testing. Credentials stay private in the ignored root .env.local.

The new migration backfills every existing Auth user into user_roles. Existing database-authorized tradex_admins emails become admin roles; all other users become user. New signup metadata cannot choose a role. Existing membership/profile triggers are preserved.

## Assign an existing user safely

Use the private Supabase SQL editor as the database owner. Obtain the existing user's UUID from Authentication / Users, verify the identity privately, then run:

    insert into public.user_roles(user_id, role)
    values ('EXISTING_AUTH_USER_UUID'::uuid, 'admin')
    on conflict (user_id) do update set role = excluded.role;

To revoke admin access:

    update public.user_roles
    set role = 'user'
    where user_id = 'EXISTING_AUTH_USER_UUID'::uuid;

Never expose a service-role key or provide client-side role writes. No app endpoint grants roles. Users can read only their own role and cannot insert/update/delete roles. Role checks use auth.uid(), not editable metadata or emails. The old tradex_admins table is retained for historical migration compatibility; it no longer determines authorization after this migration. TRADEX_ADMIN_EMAILS is no longer used by the new local app role gate.

## Routes and behavior

- /admin: existing live operations dashboard, server gated.
- /admin/daily-calls: create/edit/delete calls, publish/unpublish and manually change status.
- /calls: authenticated users see published calls, including closed/expired history.
- /admin/recommended-stocks and /admin/gainers-losers: truthful upcoming placeholders.
- /admin/users: existing membership management preserved.
- /admin/payments: existing live membership/transaction view; no fabricated payment controls.

Calls contain ticker, title, long/short direction, entry range, target, optional second target, stop, optional confidence, notes, status, publication and server-generated author/timestamps. All values are USD. Long targets must exceed the entry high and stops must be below entry low; short rules are reversed. Optional second targets must extend the first target. Prices support six decimal places, confidence is a whole percentage from 0 to 100.

Calls are admin-authored, separate from provider-backed forecasts. Status changes are manual; the application does not automatically declare targets/stops hit. Closed/expired statuses preserve history; deleting requires confirmation.

Every action authenticates and checks the database role. RLS permits only admins to mutate calls. Normal users can select published calls only. Anonymous callers have no access. Creation derives the author from auth.uid(); update cannot change author, ID or creation time. The data loader also explicitly filters publication for the member route and never selects author IDs. Missing migration errors render an actionable setup message.

The editor fields remount from the saved updated_at while preserving the form success message after a successful edit, avoiding stale field values on a second save. Server actions revalidate both admin and member routes.

## Verification

tests/daily-calls.test.ts executes all three migrations in isolated PostgreSQL (PGlite), including role escalation denial, draft isolation, publish/unpublish, consecutive edits, status changes, deletion, anonymous denial and preservation of existing live-admin gates. These are real SQL/RLS tests in an isolated database, not evidence that a migration was applied to hosted Supabase.

Authenticated hosted-development browser acceptance requires the development migration and user/admin login sessions. Never claim that acceptance passed until exercised.
