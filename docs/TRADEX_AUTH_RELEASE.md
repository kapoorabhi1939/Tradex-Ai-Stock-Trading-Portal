# TradeX authentication and Hostinger release

## Production email rollout

- Production Supabase project `gcvdsqpozbkaeidtwhir` uses `https://tradexinsights.com` as the Auth Site URL. The redirect allowlist was empty. Email confirmation is enabled. The provider is configured for eight-digit codes with a 3600-second expiry.
- Resend verified `auth.tradexinsights.com` using the DKIM TXT and the `rsend.auth` and `send.auth` CNAMEs. The sending subdomain has a single monitoring-only DMARC policy. The apex and `www` records were preserved.
- Configure a Resend **Sending access** key scoped to `auth.tradexinsights.com` in Supabase SMTP. Use `smtp.resend.com`, port 465 and username `resend`. Enter the key only in the provider's password field. Set `TradeX Insights` and `verification@auth.tradexinsights.com` as the sender. Confirm domain-level click tracking is off. The app uses a 60-second resend countdown and Supabase enforces its own server-side limits. Set the initial project Auth-email cap to four messages per hour while validating the free delivery quota.
- Preserve the old templates privately and verify the **existing signup journey** with the designated inbox while the current site is live. Apply `deployment/auth-email/confirm-signup.html` to the confirmation template before deploying the new application. The template carries both the native OTP and the existing confirmation link during the transition. Apply `recovery.html` before exposing the recovery screen. `email-change.html` and `password-changed.html` cover native account security messages. Titles are the corresponding HTML document titles. TradeX login notifications are a separate system.
- The rollout expects `TRADEX_AUTH_OTP_LENGTH=8`. The release defaults to eight. Change the server setting only if the Supabase provider configuration is changed in the same rollout. The pending flow cookie contains an email address and timestamp for 30 minutes. Supabase retains and validates the OTP. A customer can request a new code after the browser state expires. Password reset checks the code in an isolated in-memory Auth session and revokes refresh sessions after the change. Already issued access tokens remain valid until their configured expiry.
- Confirm genuine signup and recovery delivery, issuer/domain, provider receipts, Free account route denial, successful new-password sign-in and old-password rejection. Keep messages, credentials and identifying account data out of source control and screenshots. Pause legacy Vercel projects only after hosted acceptance.

## Prebuilt image deployment

The GitHub workflow tests and audits release-branch changes, scans the tracked source for secrets, builds and exercises the Linux AMD64 runtime on the GitHub runner, and publishes `sha-<commit>` to the private GHCR package. It records the resulting digest in the run summary. For a manual rebuild use **Actions → TradeX tested container release → Run workflow**, selecting `codex/unified-release-20261126`. Production deployment is a separate operator command. Pull requests and other branches have no publisher or deployment access through this workflow.

Verify the first package is private and inspect included Actions and package usage before enabling team use. The VPS operator can authenticate the Docker client once with a read-only `read:packages` credential for this package. Enter it privately using `docker login ghcr.io --username <approved-reader>` and never put it on the command line or in the TradeX environment file. The workflow holds no VPS or Auth credential.

Install the reviewed `scripts/deploy-hostinger-release.sh` under the TradeX `.tools` directory. From the Hostinger console, deploy the exact image approved in the GitHub run summary.

```bash
bash /var/www/tradexinsights/.tools/deploy-hostinger-release.sh <approved-40-character-commit> <sha256:digest>
```

The script serializes releases and checks the shared host and neighboring origins before making a change. It pins the registry digest, verifies the architecture and source/revision labels, uses the running TradeX Compose project and configuration file stack, and layers only an image override. It recreates `web` alone and monitors Docker health, HTTPS health and the three neighboring origins. Its protected rollback record contains the previous local image ID and the Compose file paths. It restores the previous image automatically when verification fails. DNS, Auth settings, secrets, schema and other services are outside the command.

For manual rollback, use the last successful release record and the Compose file paths listed in `previous-compose-files`, in order. Append the release record's `compose.rollback.yaml` as the final file. Run Compose with `--project-name tradex --project-directory /var/www/tradexinsights --env-file /var/www/tradexinsights/.env.container.local`, all of those `-f` arguments, and `up -d --no-deps --force-recreate --no-build --pull never web`. Check the running image ID against `previous-image-id`, verify `/api/health` over public HTTPS, and retest neighboring origins. Keep the rollback tag and records until a later release is accepted.

## Sprint checkpoint · 16 December 2026

- Live changes verified so far are the four scoped DNS additions and canonical Supabase Auth Site URL. Resend domain verification passed. SMTP, live template changes and hosted signup testing await the scoped sending-key confirmation. The old live application remains available for baseline testing.
- Locally implemented native signup OTP, resend and interrupted-flow recovery, password reset, email templates, the private registry publishing workflow and the restricted manual VPS deployment script. No app migration is included.
- Local verification covered 244 automated tests, 26 checks against isolated PostgreSQL, 36 anonymous/public route checks, ESLint, TypeScript, the production build and a clean production dependency audit. The mock-browser session verified the eight-digit signup, reload recovery, incorrect-code message, Free-account admin denial and password reset. The deployment command passed cutover and rollback rehearsals with Docker and HTTPS test doubles. Hosted inbox delivery is still a separate acceptance check.
- The verified Vercel `tradex-ai` project offers a reversible **Pause Project** control and lists only Vercel aliases. Complete the `tradex-unified-demo` dependency review and confirm both sites are obsolete before pausing them. Keep unrelated projects and custom domain registrations intact.
