# TradeX — prioritized implementation and retest plan

October 28, 2026 (Asia/Calcutta). **PROPOSED ONLY. No code/security fix, additive migration, ACL change, deployment or cleanup is approved by this document.**

## P0 — atomic AI admission before any paid request (HIGH; runtime admission evidence)

Real authenticated Dev evidence: Free allowance 2; three distinct-symbol claims accepted concurrently; no usage/budget reserved. Paid overrun was not attempted. Fix the application/RPC boundary together rather than treating per-symbol deduplication as budget enforcement.

Required local code changes: lib/forecasts/user-experience.ts and membership/provider orchestration. Obtain an authoritative reservation before provider.forecast; do not rely on a prior request-local usage read or promise maps in a single Node process. Preserve current model caching and cross-request deduplication. No cached hit should consume a new provider reservation.

Required additive database design: a user/month atomic budget ledger and idempotent generation reservation/ticket (or equivalent single locked counter transaction). Under a row/advisory lock or conditional atomic UPDATE, require consumed+reserved < current effective allowance, then reserve before returning admission. Cover different symbols, both providers and multiple app instances. Successful trusted finalization moves reserved to consumed; trusted failure/cancellation releases once; abandoned reservations need bounded expiry and auditable reconciliation. Client callers must not be able to refund an in-flight paid request and reuse its allowance. Keep authenticated user ownership and server-only finalization explicit.

Acceptance: two parallel uncached requests on a two-slot Free account can be admitted; the third cannot. Test last-slot contention across providers/symbols, retries, failures, timeouts, cache reuse and multi-instance behavior with a no-cost provider test harness; afterward an explicitly approved capped real-provider probe may be performed. Reject before paid I/O. Keep no-key behavior graceful.

## P0/P1 — trusted forecast provenance and bounded TTL (source finding; live abuse not attempted)

Current authenticated record_ai_forecast accepts caller payload/source data and expiry, and updates an existing entry without consuming new usage. Existing RLS protects ownership but does not prove provider provenance.

Prepare a separately reviewed additive migration and server-only code path: authenticated clients retain only legitimate own-cache reads; only the trusted generation finalizer can write forecasts and accounting. Derive user identity from validated server authentication and a reservation; never trust a browser-supplied user/model/provider/result. Validate normalized result schema, instrument/snapshot binding, source policy and server-computed bounded TTL. Preserve provider identity/provenance and reject stale/replayed/mismatched tickets. Review/revoke client EXECUTE on recording/finalization only under separate explicit approval. Do not rewrite the original applied migration.

Retest with real ordinary-user sessions: arbitrary payloads, provider/model/source spoofing, long expiry, existing-entry rewrites and cross-user IDs must fail; trusted generated/cached results must still work. No fabricated external AI output should appear in the product.

## P1 — one effective entitlement policy (source inconsistency; expired/inactive runtime tests pending)

lib/membership/server.ts currently derives entitlements/AI allowance from raw plan without applying status/period expiry; editorial RLS separately requires active/unexpired membership. Alert/quota SQL uses status inconsistently and does not uniformly consider current_period_end. Product owners must settle cancellation/past-due grace semantics before implementation; do not invent paid benefits or silently change policy.

Prepare an authoritative database effective-plan/entitlement predicate and use the same semantics in UI, research/AI, alerts, published premium content and admin metrics. Preserve raw billing history separately from current access. Default expired/ineligible memberships to the agreed access tier; do not let a client-side preview switch authorize database access.

Retest active/expired/past_due/canceled, null/future/past period ends, cancellation at period end, Free/Plus/Pro/Elite and downgrade behavior using only dedicated Dev accounts. Confirm no real payments or transaction fabrication.

## P1 — serialize alert-limit enforcement (source finding; race probe not run)

The existing before-insert trigger counts current rows without per-user concurrency serialization. Prepare a reviewed additive function replacement using an atomic account lock/counter and authoritative effective plan. Guard ownership before counting and preserve normal RLS, UPDATE/DELETE behavior and supported conditions. Do not assume sequential sixth-rule rejection proves race safety.

Retest concurrent inserts near the cap across actual authenticated connections, multi-row inserts, duplicates, inactive/expired plans and upgrades/downgrades. No live market evaluation is needed to verify count safety; use only labeled Dev records.

## P1 — enforce local-only unlimited AI and reproducible least privilege

The unlimited flag currently lacks a mandatory development-only runtime boundary. Preserve the legitimate local demo option only behind trusted development/loopback configuration, and make it ineffective in hosted/Production execution. Never depend on a spoofable browser header or client membership state.

Prepare a separately reviewed forward/idempotent hardening migration to reproduce M1-P1/M1-P2/M2-P1 on clean installs; originals remain immutable. Broad creator defaults and the remaining PUBLIC EXECUTE on timestamp trigger helper tradex_touch_updated_at merit least-privilege review. The timestamp helper returns trigger, so it is not an ordinary data RPC; no newly introduced public RPC leak was observed. Any revocation requires trigger/CRUD regression testing first. No default/global ACL edit is approved automatically.

## P2 — finish bounded runtime coverage and product polish

After P0 review/fix approval, resume rather than restart completed QA. Still pending: controlled-inbox public signup/verification, watchlist add from Research, live quotes/history/Tradex numerical output, model comparison/cache with a separately approved API-cost ceiling, price-based alert evaluation/deduplication, holding/alert/content remaining CRUD/status cases, membership expiry/inactive behavior and concurrency probes, broader private AI-data isolation, mobile/desktop visual/console/network/performance checks, and final regressions/lint/typecheck/build/audit at the fixed revision.

Current movers are a focused watchlist percentage-change ranking, not exchange-wide top movers. Published Daily Calls intentionally allow all authenticated members under current SQL; paid-only Calls would be a separate product/authorization decision. Settings' generic Plus upgrade banner should be reviewed for already-Plus users; the Free modal itself passed Plus suppression and dismissal frequency testing. Optional simulated sample layouts remain explicitly labeled and separate from actual Supabase content.

## Approval and release gates

1. Review the P0 incident evidence and approve a concrete local-code/additive-Dev-migration scope; do not silently edit/apply previously approved migration sources or grant new privileges.
2. Implement and locally validate reviewed changes; independently reverify xukxyovhsfwpqpzlhsml before any authorized migration. Preserve user data, actual Auth and existing integrations.
3. Apply only the separately approved Dev correction(s), automatically verify schema/ACL/RLS, then resume pending runtime tests. Existing test fixtures stay isolated; any destructive cleanup needs separate authorization.
4. Obtain explicit controlled-inbox and paid-provider budget approvals where needed. TradeX notifications, payments and trading remain off.
5. Run final verification once against the fixed revision and provide evidence. Git commits/pushes, Vercel Preview/Production, Production DB and VPS remain separately approval-gated and untouched.
