import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
export const qaIds = {
  admin: "11111111-1111-4111-8111-111111111111",
  member: "22222222-2222-4222-8222-222222222222",
  other: "33333333-3333-4333-8333-333333333333",
  plus: "44444444-4444-4444-8444-444444444444",
};
type LocalDatabaseOptions = {
  includeNew?: boolean;
  includeHardening?: boolean;
};
export async function localDatabase(options: boolean | LocalDatabaseOptions = true) {
  const { includeNew = true, includeHardening = false } =
    typeof options === "boolean" ? { includeNew: options } : options;
  if (includeHardening && !includeNew)
    throw Error("AI hardening requires all five preceding migrations");
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
  create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email',nullif(current_setting('request.jwt.claim.email',true),''),'role',nullif(current_setting('request.jwt.claim.role',true),'')) $$;
  grant usage on schema auth,public to anon,authenticated,service_role;grant execute on function auth.uid(),auth.jwt() to anon,authenticated,service_role;`);
  if (includeHardening)
    await db.exec(`alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
  for (const name of [
    "202609100001_tradex_mvp.sql",
    "202609160001_tradex_v2.sql",
  ])
    await db.exec(readFileSync("supabase/migrations/" + name, "utf8"));
  for (const [role, id] of Object.entries(qaIds))
    await db.query("insert into auth.users(id,email) values($1,$2)", [
      id,
      role + "@local.test",
    ]);
  await db.exec(
    "insert into public.tradex_admins(email) values ('admin@local.test')",
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/202610070001_admin_roles_daily_calls.sql",
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      "supabase/migrations/202610200001_login_notification_outbox.sql",
      "utf8",
    ),
  );
  if (includeNew)
    await db.exec(
      readFileSync(
        "supabase/migrations/202610270001_editorial_support.sql",
        "utf8",
      ),
    );
  if (includeHardening)
    await db.exec(
      readFileSync(
        "supabase/migrations/202610280001_ai_security_hardening.sql",
        "utf8",
      ),
    );
  await db.query("update public.memberships set plan='plus' where user_id=$1", [
    qaIds.plus,
  ]);
  return db;
}
export async function localIdentity(
  db: PGlite,
  id: string,
  role = "authenticated",
) {
  if (!["anon", "authenticated", "service_role"].includes(role))
    throw Error("Unsupported local fixture role");
  await db.exec("reset role;set role " + role);
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)",
    [id, role],
  );
}
