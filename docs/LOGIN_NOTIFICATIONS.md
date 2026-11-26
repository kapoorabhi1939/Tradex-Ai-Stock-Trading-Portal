# Login Notifications — disabled foundation

## Current safety state
No real recipient, credential or Supabase setting was configured for this task. The default mode is off. The browser demo uses fictional events in the existing demo storage key and does not invoke the server notification code. There is no new public notification API, auth callback, cron or deployment configuration.

The real password-login action calls scheduleLoginNotification only after signInWithPassword succeeds and the existing login destination/role check completes. Next after runs the callback after the login response. The callback checks the identity with Supabase Auth.getUser(accessToken), then checks that verified identity against the session's sub and session_id. Browser-submitted email, next, IDs and preview mode are never used as notification identity.

Notification verification, scheduling, queue or provider failures cannot change the login destination, fail a successful login or affect logout. Token refreshes, page loads and ordinary navigation do not schedule events. Signup and future OAuth callbacks are not notification triggers in this foundation.

## Modes and authorization
- off (default): no notification identity lookup, durable write or send.
- simulated: accepted only in development; a real login can validate identity but no outbound send or real identity is copied into demo history.
- live: requires all explicit authorization/storage flags, a sufficiently long HMAC secret, a separately configured server service key and the approved outbox schema.

The in-demo Simulate successful login button only demonstrates fictional event/channel states. It does not sign in a real user. Simulated and Pending Configuration are the only permitted demo channel statuses.

## Server-only environment configuration
All examples are in .env.example. Do not copy real values into documentation, client variables, screenshots or chat. Do not use NEXT_PUBLIC_ names for notification secrets or recipients.

LOGIN_NOTIFICATIONS_MODE=off
LOGIN_NOTIFICATIONS_AUTHORIZED=false
LOGIN_NOTIFICATIONS_STORAGE_ENABLED=false
LOGIN_NOTIFICATIONS_HASH_SECRET=
LOGIN_NOTIFICATIONS_SERVICE_ROLE_KEY=
LOGIN_NOTIFICATIONS_RESEND_API_KEY=
LOGIN_NOTIFICATIONS_EMAIL_FROM=
LOGIN_NOTIFICATIONS_EMAIL_TO=
LOGIN_NOTIFICATIONS_WHATSAPP_TOKEN=
LOGIN_NOTIFICATIONS_WHATSAPP_PHONE_ID=
LOGIN_NOTIFICATIONS_WHATSAPP_RECIPIENT=
LOGIN_NOTIFICATIONS_WHATSAPP_API_VERSION=
LOGIN_NOTIFICATIONS_WHATSAPP_TEMPLATE=
LOGIN_NOTIFICATIONS_WHATSAPP_LANGUAGE=en_US

Keep all three activation controls disabled until the destination recipients and separate database/storage project are explicitly authorized. Existing local Supabase configuration may target production. Never enable storage against that project as part of this demo.

## Email adapter
Uses Resend's POST https://api.resend.com/emails. Requires a valid API key, verified sending domain/from address and an authorized administrator recipient. The minimal text contains the verified login time and a short opaque event reference, without the user's name, email, IP, session token or user ID. A stable provider Idempotency-Key is derived from the durable session event key.

Reference: https://resend.com/docs/api-reference/emails/send-email
Idempotency behavior: https://resend.com/docs/dashboard/emails/idempotency-keys

## WhatsApp Business adapter
Uses the official Meta Cloud API messages endpoint. Requires a registered WhatsApp Business phone-number ID, messaging access token/permissions, a supported explicitly configured Graph API version, an approved message template and language, and the designated recipient's required consent/eligibility. Use an approved appropriate operational template, not unapproved marketing copy.

The template must have two positional BODY text parameters, in order: login timestamp, opaque event reference. Recipient must include country code and contain digits only. The adapter does not contact WhatsApp without explicit live authorization and complete channel configuration.

Meta's official collection: https://www.postman.com/meta/whatsapp-business-platform/documentation/wlk6lh4/whatsapp-cloud-api

An API acceptance ID is stored as submitted, not Sent or delivered. Delivery-confirming webhooks and signature verification remain a separate integration requirement before exposing confirmed-delivery states. No real delivery has been tested or claimed.

## Durable storage and retries
supabase/migrations/202610200001_login_notification_outbox.sql is PREPARED, NOT APPLIED. It creates only two new outbox tables and three service-only functions. It does not modify existing users, profiles, memberships, payments or authorization policies.

- HMAC session keys deduplicate the same login across instances.
- A durable per-actor five-minute throttle with an advisory transaction lock handles rapid repeated password sign-ins.
- Unique event/channel records prevent duplicate delivery jobs.
- Database leases and SKIP LOCKED claims coordinate workers.
- Attempts are capped at three, with exponential backoff.
- Resend retries retain the same idempotency key.
- WhatsApp rate-limit rejections can retry; ambiguous timeouts, 5xx responses and expired worker leases do not auto-replay WhatsApp sends.
- Old events stop auto-retrying after 23 hours, before the email provider's documented idempotency window expires.
- A lease token rejects stale worker acknowledgements.
- Anon/authenticated roles cannot read/write tables or execute the functions.
- Stored identities are keyed hashes; there are no raw user IDs/emails/session tokens in the outbox.

The manual worker is scripts/deliver-login-notifications.ts. After separate database/provider approval and configuration, run:
node --conditions=react-server --import=tsx scripts/deliver-login-notifications.ts

It processes at most ten jobs per run, uses eight-second provider timeouts and reports only counts/state or a fixed generic error. No worker scheduler was installed. With explicit process-only off/false flags it was executed and returned disabled, processed 0.

## Remaining operational requirements
A separately approved development database migration, server credentials/recipient authorization, provider setup and approved template are still required for real sending. Production use also needs worker scheduling, monitored enqueue/delivery failures, retention/cleanup policy, confirmed-delivery webhooks and provider acceptance testing. Capture is best effort if the durable queue itself is unavailable; login intentionally remains successful. This foundation is not a claim of production-ready end-to-end delivery.

Tests use injected HTTP mocks and an isolated in-memory PGlite database only. No existing Supabase database was migrated or written.