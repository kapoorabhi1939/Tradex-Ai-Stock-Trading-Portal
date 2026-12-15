# TradeX CIO testing guide

Use the existing account on [TradeX](https://tradexinsights.com) after the internal release is deployed. Hosted research access uses the CIO account’s approved Supabase UUID or an existing administrator role. Your membership still controls ETF and index access. Start with the synthetic workflows to evaluate the tools without provider requests.

## Research and backtesting

| Where to go | Scenario to try | Data and execution |
|---|---|---|
| Research → AI Research Agents | Select **Fixture simulation**, run the five-agent workflow and inspect each role’s evidence, assumptions and risks. Compare a second instrument or configuration. | Synthetic prices and deterministic mock reasoning. Provider-backed agent conclusions require separate activation. |
| Research → Market Scanner | Run a scan, change the momentum or volatility filters, and compare the shortlist. | Synthetic instruments in internal simulation mode. Real discovery is separately gated. |
| Research → Index Forecasting | With Plus or above, choose S&P 500, Nasdaq-100 or Dow Jones and calculate the synthetic ETF scenario. | Generated prices for the SPY, QQQ and DIA proxy scenarios. Estimates use USD per ETF share. |
| Strategies → Trading Simulator | Change the SMA or EMA crossover periods, run a replay, compare backtests and save a simulation. | Synthetic AAPL, TSLA or NVDA daily bars. Orders are simulated. |
| Strategies → Python Strategy Lab | Run SMA crossover, EMA crossover or RSI recovery. Set the dates, cash allocation, commission and adverse slippage. Compare strategy and buy-and-hold curves. | Synthetic AAPL, TSLA or NVDA is available in the internal release. Live daily observations and ETF backtests require market-data approval and eligible membership. |
| Saved execution history | Reopen a result after refreshing or signing back in. Download JSON for offline review. | Private account history on the server volume. Opening saved runs does not start analysis. |

The existing Stock Research page still displays provider market data where available, calculated indicators and the TradeX quantitative forecast. ChatGPT can display an eligible cached forecast. Claude displays an unavailable state if its configuration or result is missing. Saved historical results are dated observations. A synthetic badge identifies generated data.

## Run a repeatable evaluation

1. In Python Strategy Lab, choose synthetic AAPL, SMA, and periods 10 and 30. Run the full window. Note the benchmark return, maximum drawdown, Sharpe, win rate, commission and slippage. Use the order history to check that fills follow signals at the next bar’s open.
2. Choose **Exploration** and set your parameters. Record the settings before opening **Holdout**. Run Holdout with those same settings. Compare the result with buy-and-hold over that test period.
3. Choose **Walk-forward**. Expand each of the three sequential folds and compare return, drawdown and Sharpe. Each fold starts in cash and uses expanding prior history for indicators. The main test-period equity curve carries positions across folds. The lab does not fit or optimize parameters between folds.
4. Re-run with identical parameters. The saved JSON includes the candle dataset SHA-256 so you can confirm that both runs used the same prices. A matching fingerprint identifies the input candles. Report mismatches in settings, dataset or engine version separately.

Annualized Sharpe uses daily equity returns, sample standard deviation, 252 sessions and a zero risk-free rate. It is unavailable for a flat or insufficient series. Win rate counts closed trades. Maximum drawdown measures the largest percentage decline from a running high. The simulation models commission and adverse slippage with next-open fills, whole shares and mark-to-market open positions. It omits dividends, taxes, financing, liquidity and market impact. Repeatedly tuning against the same holdout can overfit it. A fixture result cannot establish historical trading performance.

## Test access and failures

- Use an ordinary Free account to verify the new internal execution and saved history stay restricted. Core account pages should still work.
- Use an approved Free CIO account for fixture stock workflows and verify index execution is gated. Use an approved Plus account for the synthetic index scenario.
- Shorten the Python date range until validation rejects the run. Open a saved run from a second account and verify it is unavailable. Verify the real research controls remain disabled with simulation settings.
- Exercise profile settings, watchlists, portfolio, alerts, calls, insights, recommendations and support on desktop and mobile. Use your existing account and coordinate any real data writes with the deployment owner.
- Report the URL path, approximate time and timezone, role and plan, viewport, selected source and steps. Include the run ID or dataset fingerprint and a cropped screenshot if relevant. Keep credentials, session details and private data out of the report.

Real scanner and five-agent execution need the proposed shared-quota migration, provider and spending authorization, commercial market-data approval and a bounded hosted test. Real index and Python datasets can be approved independently of paid AI. Direct index data, live broker orders, payments and outbound notifications are outside this release.
