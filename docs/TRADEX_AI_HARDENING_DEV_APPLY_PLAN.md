# TradeX Dev — proposed AI security hardening application

APPROVED AND EXECUTED on TradeX Dev only, October 29, 2026. Verification PASSED. This is the preserved execution plan; DO NOT RERUN. See TRADEX_AI_HARDENING_DEV_RESULTS.md for actual results. Configuration/runtime sections still require separate authorization.

## Exact proposed scope

Target ONLY TradeX Dev `xukxyovhsfwpqpzlhsml`.

Apply exactly one new additive migration:

`supabase/migrations/202610280001_ai_security_hardening.sql`

SHA256: `83d0bbcda88691536a85c3afa6ceb2edd275b71fcd6764add05866c5ad8024c1`

Dependencies, already applied (do not rerun):

1. `202609100001_tradex_mvp.sql`
2. `202609160001_tradex_v2.sql`
3. `202610070001_admin_roles_daily_calls.sql`
4. `202610200001_login_notification_outbox.sql`
5. `202610270001_editorial_support.sql`

The approval would permit this reviewed migration's DDL, additive provenance columns, ACL revocations/grants, scoped creator-default changes and official history entry for `202610280001` only. It would not authorize user/membership updates, history repair of existing versions, enabling unlimited mode, service-key retrieval/configuration, paid calls, fixtures, notification/payment activation, cleanup or any hosting/release operation.

## Before the write

1. Keep all old AI workers/dev servers stopped. Blank paid-provider credentials in the owned test process; do not edit root secret values. Updated app code must be the only code restarted afterward. Legacy recording/generation RPCs intentionally lose execution privileges.
2. Use the existing authenticated official CLI, independently verify project list identity and database target `xukxyovhsfwpqpzlhsml`; compare configured Dev host with the private original-production host without printing either credential. Abort on collision/mismatch.
3. Use READ ONLY diagnostics to capture current schema, role/default/table/function/column ACLs, policies, triggers, constraints/indexes and exact five-version official history. Respect retained runtime fixtures; do not demand empty tables.
4. Confirm no new security tables/functions/provenance columns or unexpected history version exist. Check actual original migration hashes and the exact new SHA256 above. Stop on any mismatch, including unexpected custom objects/default grants or inherited powers.
5. Compare the proposed change with the native PostgreSQL-tested contract and approve the intended diff: three new RLS tables, four columns, ten new functions, replacement alert-trigger function, retired/client/helper ACL removal, five service-only worker RPC grants and postgres/public creator defaults. Existing twenty tables/data, policies and triggers must otherwise remain intact.

## Controlled execution after approval

1. Create an ignored, isolated CLI work directory, explicitly linked to this Dev reference. Copy only the unchanged original five migrations plus the one approved migration. No root/untargeted migration push.
2. Run official CLI migration list and dry run against that explicit target. The only pending version must be `202610280001`; stop otherwise. Do not use include-all, repair, reset or force options.
3. Apply the single pending migration through the official CLI from the isolated directory. Preserve its BEGIN/COMMIT wrapper, five-second lock timeout and 60-second statement timeout. Failure rolls back the SQL transaction; stop, inspect read-only state, and never assume partial success or blindly rerun.
4. Confirm official history is exactly the previous five plus `202610280001`; no other version is recorded/replayed.

## Read-only verification before restarting generation

Run `docs/TRADEX_AI_HARDENING_VERIFY.sql` via the existing target-pinned `queryFile()` read-only runner. All twelve summary checks must pass:

- Three new RLS tables and correct own-ledger SELECT policy; worker/private tables have no client policies.
- Exact trusted/retired/helper function bodies, security-definer settings, empty search paths, owner isolation and effective anon/authenticated/service ACLs.
- Narrow new-table privileges; no client MAINTAIN/TRUNCATE/REFERENCES/TRIGGER on any application table.
- Four provenance columns and all 23 application tables with RLS.
- Required original CRUD retained; all application PUBLIC function EXECUTE denied; client roles cannot create in public or inherit owner authority.
- Local unlimited policy still OFF.

Additionally compare the fresh pre/post catalog: old policies, trigger definitions, existing columns/constraints/indexes and non-targeted functions/ACLs unchanged. The new alert function/retired helper ACLs are intentional changes. Old M1/M2 fingerprint verifiers that expect the legacy alert body or legacy RPC permissions must not be used to undo the fix; use the hardening-aware verifier plus targeted unaffected baseline checks.

The verification SQL reads catalogs and the non-secret policy singleton only. It does not invoke reserve/start/complete/fail/budget (those can mutate), authenticate users, create data or expose credentials. Save sanitized PASS/FAIL evidence privately; update the manual log and automation status only after actual execution.

Stop on any mismatch. Do not automatically rewrite SQL, grant privileges, roll back by resurrecting unsafe RPC access or make additional remote corrections. The app remains fail-closed until resolution.

## Separate configuration/runtime approval afterward

A private local `SUPABASE_SERVICE_ROLE_KEY` is necessary for trusted RPC calls. A new key must be supplied through private local configuration only; do not send it in chat. The existing private notification key is not silently repurposed. Missing configuration results in unavailable external forecasts, never an unsafe fallback. This proposal does not enable development-unlimited policy; that would be a separate explicit scoped operation.

Once migration/configuration are verified and runtime writes are separately approved:

1. Reuse the retained two Dev members and UUID-role administrator. No fresh accounts or fixture cleanup by default.
2. First test authenticated worker-RPC denial for ordinary/anonymous clients, forged forecast/usage denial, own-history RLS and cross-user denial.
3. Reproduce Free allowance two vs three concurrent real-app requests with a local mock provider boundary, then verify ledger/reservations, duplicate retries, expiry/failure and cache refresh. Such tests write dedicated Dev rows and need that runtime approval.
4. Exercise inactive/expired/paid-plan gates and concurrent alert creation against dedicated Dev fixtures, restoring only separately authorized QA membership changes. No real payments.
5. Resume previously incomplete portfolio deletion/live valuation, watchlist Research add, alert edit/delete/evaluation/history, Daily Calls status/unpublish, remaining support flows, signup-email decision and responsive/browser-console acceptance.
6. Real Twelve Data/OpenAI access requires a separately agreed bounded provider budget. One capped OpenAI call plus cache refresh can validate the vendor integration after approval; do not incur it as part of migration verification. Claude remains honestly disconnected without its official key.
7. Re-run final app checks only after any resulting fixes. No commit, push, deploy, Production access, VPS change, payments, trading or TradeX outbound notifications are authorized by this plan.
