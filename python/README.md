# TradeX Python Strategy Lab

Python implements all three strategies, indicator arrays, signals, next-open fills, position sizing, whole-share cash accounting, fees, slippage, buy-and-hold comparison, equity curves and performance statistics. The browser renders these returned values.

## Local setup

From the repository root in PowerShell, run the following commands.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r python/requirements.txt
.venv\Scripts\python.exe -m pytest python/tests -q
npm run dev -- --hostname 127.0.0.1
```

The interpreter automatically resolves to the repository's virtual environment. An optional server-only TRADEX_PYTHON_EXECUTABLE specifies an alternative trusted interpreter. The working directory must be the repository root.

The local demonstration is at /algo-preview/python. A local Research Lab session is required to read saved real ETF snapshots or to request market history. Synthetic fixtures work only for AAPL, TSLA and NVDA and remain clearly labeled.

The authenticated application is at /strategies. Its page and API require Supabase authentication. Production execution also requires TRADEX_PYTHON_ENABLED=true and TRADEX_MARKET_DISPLAY_APPROVED=true. These flags require separate deployment and data-license approval.

## Execution assumptions

Signals use completed closes. A queued order fills at the following candle's open, rounded to four decimals after adverse slippage. Cash, fees, realized P&L and equity round to cents using JavaScript-compatible rounding. Buys use the configured percentage of cash, reserve commission and purchase whole shares. Sells close the existing long position. The last candle's signal is canceled because no following open exists.

SMA and EMA full-window results match the TypeScript engine on all 12 tested combinations of three deterministic fixtures, two strategies and two execution configurations. The original TypeScript engine and simulator remain available.

Exploration uses the first 70% of the selected date range, with at least 60 bars. Holdout begins with fresh capital and no position. Earlier prices only warm the indicators. Python warms EMA/RSI with the complete preceding price prefix. The existing Research Lab's TypeScript holdout slices its warmup to the long-period length, so EMA initialization can differ. Full-window parity does not assert equality between those different holdout initialization policies.

Python also rejects an exit if its commission would make cash negative after an extreme price collapse. The legacy TypeScript sell path lacks that exit-fee check. The tested equivalent configurations avoid this edge case. A dedicated Python test reproduces it and verifies that borrowing is prevented.

RSI mean reversion enters as Wilder RSI recovers above the entry threshold and exits on an upward cross through the exit threshold. Flat RSI is 50. A test with no closed trades returns an unavailable win rate.

Both strategies and buy-and-hold mark open positions at the final close. Buy-and-hold invests all initial capital after its entry commission and slippage. It omits a terminal exit fee because the position remains open. Strategy sizing can be lower.

## Bounds and failures

Only approved strategy names and bounded numeric settings are accepted. There is no arbitrary Python input or user-selected script path. The adapter sends at most 600 KB of validated JSON, accepts at most 2 MB of output and terminates calculation after 15 seconds. The dataset is limited to 2,000 daily bars.

A filesystem lease permits one Python child across local Next.js processes. OMP, MKL and OpenBLAS use one thread. On Linux the child also enforces 12 CPU seconds, a 1 GiB address-space cap, 64 file descriptors and disabled core dumps. Windows uses timeout, input, output and one-job bounds; Linux resource limits are tested during the separately approved VPS staging process.

A failed child releases its lease after exit. A killed parent can leave .cache/python-lab/compute.lock. To recover, inspect owner.json, verify that the recorded Next.js process and Python child have stopped, and remove only that fixed lease directory. Never remove an active lease. The browser retains its previous successful result when a new run fails.

The child receives a minimal environment without API keys, Supabase credentials or the Research Lab token. Its errors expose a bounded message. Server paths and Python traceback details stay private.

## Market calendar

python/export_calendar.py exports the XNYS schedule to lib/index-forecast/us-sessions.json. Scheduled holidays and early closes for 2026–2028 were cross-checked against the NYSE calendar. Coverage is bounded to 2025–2028. Refresh and review the table if the exchange announces an unscheduled closure.

The generator uses exchange_calendars, Pandas and NumPy. The application reads the exported table without spawning Python for each forecast.

## Self-hosting preparation

Use an Ubuntu virtual environment installed from python/requirements.txt. Install Node dependencies with npm ci and build with npm run build -- --webpack. The verified Windows production build used Webpack. Run Next.js from the full repository so python/runner.py, python/strategies and python/backtesting are available. Keep the virtual environment and .cache out of source control. Next.js standalone packaging must separately include those approved Python source directories.

A future systemd service can use these settings after deployment approval.

```ini
WorkingDirectory=/srv/tradex
Environment=NODE_ENV=production
Environment=TRADEX_PYTHON_EXECUTABLE=/srv/tradex/.venv/bin/python
Environment=OPENBLAS_NUM_THREADS=1
Environment=OMP_NUM_THREADS=1
Environment=MKL_NUM_THREADS=1
ExecStart=/usr/bin/node /srv/tradex/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
MemoryMax=3G
TasksMax=64
NoNewPrivileges=true
Restart=on-failure
```

Keep private environment configuration outside published assets and load it securely into the service. The example requires installation, permissions, a reverse proxy, HTTPS and staging verification before use. No service has been installed or changed.
