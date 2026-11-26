# TradeX Dev — Migrations 3–5 final results

October 28, 2026 (Asia/Calcutta). **PASS — approved schema batch complete.**
Target independently verified: **xukxyovhsfwpqpzlhsml**, TradeX Dev, PostgreSQL 17.11.

| Stage | Applied source | Database result | Tables with RLS | Policies | Functions |
|---|---|---|---|---|---|
| 3 | 202610070001_admin_roles_daily_calls.sql | PASS | 15 | 16 | 18 |
| 4 | 202610200001_login_notification_outbox.sql | PASS | 17 | 16 | 21 |
| 5 | 202610270001_editorial_support.sql | PASS | 20 | 22 | 26 |

Each source fingerprint matched the approved original. Each isolated official CLI dry-run selected exactly the one next migration; vault/seed/custom-role updates were excluded. Full stage-aware read-only verification passed after each stage before continuing. Original M1/M2 and all patch SQL remain unchanged.

Official history now contains exactly:

- 202609100001 — tradex_mvp
- 202609160001 — tradex_v2
- 202610070001 — admin_roles_daily_calls
- 202610200001 — login_notification_outbox
- 202610270001 — editorial_support

Final suite: **20/20 RLS-enabled tables, 22 policies, 26 functions, 44 indexes, 13 triggers**. Every application column/default/nullability, constraint (using PG17-compatible NOT NULL checks), index, exact policy expression, trigger, function body/settings/owner and table/column/function ACL matched tested stage expectations. Expanded M1 7/7; post-M3 M2 12/12. The admin predicate changed only as specified in Migration 3; own-role read/admin-only publication/author integrity and support ownership/admin guards remain intact. Notification tables/RPCs are service-only; no client execute or table access. No unexpected schema/permission difference.

Local verification: 8/8 safety/stage tests, actual null-actor guard denials, client notification RPC denial, injected MAINTAIN drift detection, local transaction rollback, official CLI dry-run/success-history/failure-rollback tests passed. No local or remote Auth users/admins were created. Targeted lint and git diff --check passed. These checks do not claim positive authenticated Dev CRUD or runtime signup acceptance.

All Auth/application data counts are zero, including roles, content, calls, support, events/deliveries and transactions. No notification RPC/worker was invoked, no email/WhatsApp sent, and no payment/trading activation occurred. No Production DB access, original Vercel change, GitHub push/commit, deployment, VPS or environment-value change.

## Outstanding review / integration risks

- Positive authenticated normal-user/admin CRUD, actual signup trigger behavior with users and cross-account runtime isolation await separate Dev account/admin-provisioning approval. Schema, policy, function and ACL verification are complete; runtime user QA has not begun.
- Existing authenticated forecast-cache write/provenance and TTL trust must be hardened before Production.
- Atomic quota reservation before paid AI calls and alert-count concurrency require Production hardening.
- Membership status/expiry consistency and a mandatory development-only boundary for unlimited AI remain open.
- Broad creator default ACLs remain unchanged; existing corrections are separately journaled, so a separately reviewed forward hardening migration is needed for a clean full replay. No unapproved migration was added/applied.
- Existing PUBLIC EXECUTE on tradex_touch_updated_at is unchanged (returns trigger; not an ordinary data RPC). Consider least-privilege hardening separately; none of the newly introduced helpers exposes client EXECUTE.
- Published Daily Calls are readable by all authenticated users under the approved SQL. Paid-only Daily Calls RLS is not implemented; do not claim a UI gate is database enforcement.

Production release is **not** authorized by this completed Dev schema batch. No further writes or runtime user testing will begin without separate authorization.
