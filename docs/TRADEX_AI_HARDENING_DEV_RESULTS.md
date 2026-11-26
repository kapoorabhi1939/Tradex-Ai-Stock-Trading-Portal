# TradeX Dev AI hardening — applied and verified

Result: **PASS**. Completed October 29, 2026 (Asia/Calcutta). Runtime testing has NOT started.

## Exact operation

- Target independently verified through authenticated official CLI project identity and actual read-only database connection: TradeX Dev, `xukxyovhsfwpqpzlhsml`, PostgreSQL 17.11. Production was not contacted.
- Only migration `202610280001_ai_security_hardening.sql` was applied through official CLI db push, explicit project ref, isolated workdir containing exactly the six reviewed migration sources, skip-vault and exactly one pending version.
- SHA256: `83d0bbcda88691536a85c3afa6ceb2edd275b71fcd6764add05866c5ad8024c1`. Source bytes remain unchanged.
- Started UTC: 2026-10-29T05:37:33.798Z; applied UTC: 2026-10-29T05:37:53.915Z; complete verification UTC: 2026-10-29T05:40:18.354Z.
- Original five migrations were already applied; they were not rerun, rewritten or repaired.
- Transaction safeguards: original BEGIN/COMMIT, five-second lock timeout, 60-second statement timeout. Post-commit reversal would require separate reviewed authorization; no rollback or extra correction occurred.

## Actual Dev verification

The prepared verifier ran in an explicitly READ ONLY transaction against Dev. All twelve checks passed:

| Check | Result |
|---|---|
| all_application_rls_pass | PASS |
| all_public_function_execute_denied_pass | PASS |
| all_tables_excessive_client_privileges_denied_pass | PASS |
| client_roles_unprivileged_pass | PASS |
| new_tables_least_privilege_pass | PASS |
| new_tables_rls_pass | PASS |
| original_crud_preserved_pass | PASS |
| private_worker_tables_pass | PASS |
| provenance_columns_pass | PASS |
| quota_rls_policy_pass | PASS |
| trusted_and_retired_functions_pass | PASS |
| unlimited_disabled_pass | PASS |

Additional read-only acceptance:

- Official history contains exactly 202609100001, 202609160001, 202610070001, 202610200001, 202610270001, 202610280001 with the matching migration names.
- Full catalog equals the isolated PostgreSQL-tested post-hardening contract: **23 tables, all RLS-enabled; 23 policies; 36 functions; 50 indexes; 13 triggers**. Comparison includes column types/defaults/nullability, non-NOT-NULL constraint definitions, index definitions, policy expressions, enabled triggers, function signatures/bodies/owners/search paths/volatility/ACLs, effective table and column permissions.
- Existing database role flags and managed/global default ACLs are unchanged. Only the reviewed postgres/public creator-default grants changed. No unexpected PUBLIC/anon/authenticated privilege escalation.
- All 21 pre-existing data fingerprints (20 application tables plus Auth users) match before/after, excluding only the four intentionally additive forecast metadata columns. All retained fixture counts match, including three Auth users, three roles, three memberships, one holding, five alerts, two Calls, five editorial entries and one support ticket/two messages. No account/role/membership modification occurred.
- Original M1 CRUD privileges and trigger/policy contracts remain intact. M2 membership/transaction/forecast history access, M3 UUID admin/Calls contracts, M4 service-only outbox contracts and M5 editorial/support contracts match the hardening-aware native metadata expectation. Legacy AI RPC execution and the alert function/ACL changes are intentional; old verifier fingerprints are not used to undo them.
- Seven invariant checks passed: existing effective membership/allowance results; zero quota accounts; zero forecast reservations; owner policy default OFF; no legacy forecasts marked trusted; empty notification outbox; no payment records. Membership checks read the three existing fixtures; no new expired/inactive fixtures were created.
- Database default and authenticated/service role settings support READ COMMITTED and normal writable runtime transactions: 3/3. The diagnostic transactions themselves were READ ONLY.
- Client isolation for migration-history metadata: 16/16 checks.
- New worker RPCs are service-role-only, internal helpers owner-only, ledger SELECT restricted by owner RLS, and reservation/policy tables inaccessible to ordinary clients. Legacy unsafe RPC access is revoked. Unlimited mode remains OFF.

## Application readiness and remaining risks

The actual Dev schema, function definitions and permissions now match the new local application contract. Server service credential present in local configuration: **no — private configuration remains necessary**. No key was retrieved, printed, changed or silently repurposed. Missing/invalid trusted configuration fails closed; independent Tradex functionality is preserved.

Authenticated PostgREST/browser integration, quota concurrency and cache behavior against hosted Dev have NOT been rerun. Earlier local evidence remains 125/125 application regressions and 26 native PostgreSQL security groups, with no paid calls; it is not substituted for real Dev runtime acceptance. Targeted read-only tooling tests ran again: 8/8 PASS; targeted tooling lint passed. No application-code change required repeating the full build/test suite during this migration operation.

Ambiguous provider dispatches still intentionally count one slot; confirmed failure/unused reservation releases it. Historical unverified forecast rows, if later present, remain owned history but cannot become trusted cache hits. Broad service credentials need private handling; global/managed creator defaults still require explicit function ACL review in future migrations. No independent vendor attestation or complete external penetration audit is claimed.

## Boundaries and next authorization

No users/admins created, no retained account altered/deleted, no quota-mutating RPC called, no paid provider request, no notifications/payment/trade activation, no Production access, Git commit/push, Vercel deployment or VPS change. Root .env.local unchanged. No extra migration/repair/fix was applied.

Next: separately approve trusted local server credential setup (if absent) and controlled runtime testing with the retained Dev accounts. Start with ordinary/anonymous RPC denial and own-history isolation, then Free two-vs-three concurrent mock-provider requests, duplicates/failure/expiry/cache refresh, membership/alert limits and remaining interrupted acceptance. Any real paid provider call requires separate bounded approval. Keep runtime testing paused until authorized.

Private receipts: .tools/tradex-dev-db/M6-*.json; ignored staged migration sources: .tools/tradex-dev-stages/approved-ai-hardening-202610280001/. Do not commit credentials, caches or private receipts.


Final official CLI migration list: all six local/remote versions match; none pending. An auxiliary display-only assertion initially assumed two appearances of each version, but the CLI also renders these 12-digit versions in its time field. Read-only row-aware inspection passed; the authoritative history query and 12/12 database verification had already passed. This was a local harness-format issue, not a database mismatch; no retry of the migration, history repair, privilege repair or additional database write occurred. Final local secret/client scan and git diff check also passed; nothing staged.
