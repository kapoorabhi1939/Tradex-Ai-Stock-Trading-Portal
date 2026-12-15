# CIO sprint verification

The simulation release candidate is ready for review. Testing used local production builds, isolated fixture accounts and databases, plus a network-isolated Linux Docker container. Chrome exercised the original authenticated Next.js routes against the isolated Supabase-compatible service. The market browser run used synthetic provider-shaped responses. The live website, Production Supabase and TradeX Dev were outside this sprint’s test environment.

## Feature results

| Feature | What was exercised | Status |
|---|---|---|
| Registration | Browser submission of name, email, matching passwords and terms, then confirmation state. | Pass with local Auth fixture. Actual delivery and link confirmation pending. |
| Authentication and account | Admin routing, CIO/Plus/ordinary Free sign-in, session refresh, profile save and sign-out followed by protected redirect. | Pass with local Auth fixture. |
| Dashboard and Markets | Signed-in navigation and layout at 1440 and 390 pixels. Dashboard watchlist verified after refresh. | Pass locally. Live data and interactive market catalog were outside the fixture run. |
| Stock Research and indicators | Mock provider wire response, rendered 260-bar history, 1M control and moving-average toggle, indicators and responsive chart. | Pass with mock data. |
| TradeX forecasts | Quantitative forecast rendered beside the comparison with the isolated price inputs. Existing forecast math tests passed. | Pass locally. |
| ChatGPT and Claude | Both unavailable cards rendered with keys absent. Automated structured result and unavailable-state tests passed for both adapters. | Pass for disconnected UI and mocked adapters. Real generation and hosted cache behavior were not repeated. |
| AI Research Agents and Market Scanner | Five-role simulation completed and opened through the authenticated workspace. Run was saved and read after refresh. Both live endpoints rejected start requests. | Pass for synthetic mode and authorization. Real agents/search require approval. |
| Index Forecasting | Authorized Plus ran a simulated ETF-proxy forecast. Free request and cross-account result access were denied. SPX, NDX and DJI fixture calculations passed automated checks. | Pass for synthetic mode. Real ETF observations require approval. |
| Trading Terminal and algorithmic simulations | Completed synthetic backtest with order history, then saved the administrator’s result. | Pass locally. |
| Python Strategy Lab | Browser walk-forward run, three folds, Sharpe, drawdown chart, benchmark, saved result and JSON download. Actual Docker Python execution. | Pass for synthetic data. |
| Historical backtesting | Automated historical input validation, next-open order accounting, commissions, slippage, chronological holdout and future-price invariance. | Pass for algorithm and fixtures. A new licensed historical feed was not exercised. |
| Portfolio | Create, two consecutive edits with correct editor values and cost basis, refresh, delete and confirm deletion after refresh. | Pass with isolated data. |
| Watchlist | Add AAPL from research, see it on dashboard after refresh and remove it. | Pass against isolated fixture. |
| Price alerts | Create and persist rules, edit threshold text, trigger against fixture quote, evaluate twice and verify zero new matches on the second evaluation with unchanged history count. | Pass with isolated fixture. Real scheduled notifications remain disabled. |
| Daily Trading Calls | Admin created draft, member could not see it, admin published and unpublished, member visibility changed. | Pass with isolated fixture. |
| Recommended Stocks and Market Insights | Admin created and published premium content. Plus saw it and Free did not. Unpublishing removed it. | Pass with isolated fixture. |
| Top Movers | Member and administrator pages checked for authenticated navigation and widths. | Partial. Create, rank and publish were not separately exercised in Chrome. |
| Support Tickets | Member created a ticket, administrator opened it and replied. Ownership and status rules have automated coverage. | Pass for browser ticket and reply, with automated coverage of permissions. |
| Membership and administrator permissions | Admin changed a fixture member to Plus and back to Free. Member’s account reflected each change. Ordinary member denied from admin and private research. | Pass with isolated fixture. Billing history was checked as a page only. |
| Saved research, results and checkpoints | Browser saved, reopened and downloaded an owned result. Foreign output denied. Docker retained checkpoint bytes across recreation and rejected a missing volume. | Pass locally. Hosted storage/proxy and real interrupted provider work remain acceptance items. |

The browser checked 30 authenticated routes at 1440 and 390 pixels without document overflow. The stock chart also passed the 390px check with loaded fixture history. These checks cover the listed routes and the workflows above. Individual secondary links, every form variation and every browser control were not independently exercised.

## Implementation and verification

Added annualized strategy and benchmark Sharpe, a drawdown plot, dataset fingerprinting and three chronological test folds with fixed parameters. Improved history listing so it reads only small summary headers rather than loading full research reports into memory. Covered the case where a storage failure would otherwise leave an in-process admission gate occupied. Added entitlement and commercial display checks when reopening saved results. Fixed the loopback test service’s PostgREST batch-insert emulation after browser alert evaluation exposed the mismatch.

| Check | Result |
|---|---|
| Complete TypeScript regression suite | 238/238 passed. The fixture-service tests passed 2/2 again after the final test harness correction. |
| Python engine and worker tests | 21/21 passed. |
| Isolated PostgreSQL M1–M7 rehearsal | 7/7 passed. Two of 24 simultaneous Free attempts were admitted across forecast and research requests. Twenty duplicate completions consumed one allowance. |
| ESLint, TypeScript and production build | Passed, including Linux standalone Docker build. |
| Network-isolated Docker | 30 smoke/security checks plus 35 route smoke checks passed. The image executed real Python and returned three walk-forward folds. |
| Container recovery and limits | Checkpoint bytes persisted across recreation. Missing volume refused startup. Verified read-only root, 1 CPU, 2 GiB memory and 128 PID cap. Local idle sample approximately 146 MiB. |
| Audit and secrets | Production npm audit reported zero vulnerabilities. Source scan and client bundle scan passed. |
| Git | Uncommitted candidate diff prepared. Whitespace check passed. |

## Release boundary

Simulation-only deployment uses the six installed migrations. The approved CIO UUIDs, Docker volume mapping, TLS reverse proxy and real hosted sessions still need verification after the authorized rollout. Browser checks used fixture sessions and did not deliver email or spend provider credits. Actual VPS peak load remains unmeasured.

Paid research needs separate authorization for the proposed M7 quota accounting policy and remote migration, plus commercial data rights, provider/model settings and a specific spending budget. No paid or live broker execution, payment, notification, deployment, Git push or database migration was performed on a remote service.

Use [the release candidate commands](CIO_RELEASE_CANDIDATE.md), [deployment and rollback runbook](HOSTED_RESEARCH_DEPLOYMENT.md) and [CIO testing guide](CIO_TESTING_GUIDE.md).
