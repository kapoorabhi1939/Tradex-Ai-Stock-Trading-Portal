# CIO simulation release candidate

The candidate is prepared on `codex/unified-release-20261126`, based on `78fd6be27ca81fd2205222c08b71f0e854d7b7b8`. Review the candidate patch and the deployment runbook before granting the consolidated commit, push and Hostinger approval. The migration file is review material for a separate future operation.

## After consolidated approval

From the existing repository in PowerShell, use the candidate’s reviewed path manifest to stage its exact files. If the branch, base or patch has changed since review, inspect the difference before proceeding.

```powershell
git branch --show-current
git rev-parse HEAD
git status --short
$paths = Get-Content -LiteralPath '.tools/hosted-research/cio-release-paths.txt'
git add -- $paths
git diff --cached --check
git diff --cached --stat
git commit -m "feat: prepare hosted CIO research and backtesting"
git push origin HEAD:refs/heads/codex/unified-release-20261126
git ls-remote origin refs/heads/codex/unified-release-20261126
git rev-parse HEAD
```

Verify the branch and SHA before touching the VPS. On Hostinger, use the existing checkout and Compose project, preserving the old image tag, environment and named volumes. Fetch the reviewed branch and check out the verified SHA without discarding local changes. Use the Stage A environment block and deploy commands in [the hosted research runbook](HOSTED_RESEARCH_DEPLOYMENT.md). Confirm current proxy Host forwarding, volume ownership, sufficient free disk and health before switching the container. Keep provider execution switches off and verify that no automatic deployment integration will race the manual rollout.

```bash
git status --short
git fetch origin refs/heads/codex/unified-release-20261126
git rev-parse FETCH_HEAD
# Compare with the approved release SHA before continuing.
git switch --detach <approved-release-sha>
docker compose --env-file .env.container.local config --quiet
```

The runbook specifies backup, build, startup and rollback in the existing Compose project. Preserve both the previous image and volume backups until the signed-in smoke test is complete. Stage A works with the six installed migrations.

## Hosted acceptance

1. Open health, login and signup. Verify an anonymous request cannot open private pages or run research. Complete a real signup email round trip only with an approved inbox.
2. Sign in as ordinary Free, authorized Free CIO, authorized Plus CIO and administrator. Verify positive and negative access, session persistence, mobile navigation and the original daily workspace.
3. Run scanner and five-agent fixtures, terminal simulation, Python holdout and walk-forward, and an eligible index fixture. Inspect synthetic badges, comparison metrics, saved histories and JSON export. Check another account cannot retrieve the result.
4. Recreate the web container with its named volumes intact at a coordinated time. Verify healthy startup and account history persistence. Observe CPU, memory and disk pressure during a single active Python run. Review application and proxy errors without collecting secrets.
5. Check notification and payment settings remain disabled, plus market and model execution gates. Roll back using the previous image and environment if authentication, resource usage or data isolation fails.

Separate approval is required for the provider-backed release. Review the M7 fingerprint, shared monthly usage policy, live market data rights and specific spending limits. Inventory provider credentials by name only. No database migration is part of the simulation release.
