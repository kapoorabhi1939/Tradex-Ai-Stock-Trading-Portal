"""Backtest with close signals and next-open fills, matching the TypeScript simulator."""
import math
import statistics
from datetime import date
from strategies.signals import strategy_signals


def rounded(value, places=2):
    # Match JavaScript Math.round, including negative half-cent P&L.
    scale = 10 ** places
    return math.floor(value * scale + 0.5) / scale


def validate(payload):
    if not isinstance(payload, dict) or set(payload) != {"config", "candles"}:
        raise ValueError("Expected config and candles.")
    config, bars = payload["config"], payload["candles"]
    fields = {"symbol", "strategy", "shortPeriod", "longPeriod", "rsiPeriod", "rsiEntry", "rsiExit",
              "capital", "sizePercent", "fee", "slippageBps", "window", "start", "end"}
    if not isinstance(config, dict) or set(config) != fields:
        raise ValueError("Unsupported configuration fields.")
    import re
    if not isinstance(config["symbol"], str) or not re.fullmatch(r"[A-Z][A-Z0-9.]{0,9}", config["symbol"]):
        raise ValueError("Invalid symbol.")
    if config["strategy"] not in ("sma", "ema", "rsi") or config["window"] not in ("full", "explore", "holdout", "walk-forward"):
        raise ValueError("Invalid strategy or test window.")
    bounds = {"capital": (100, 10000000), "sizePercent": (1, 100), "fee": (0, 1000),
              "slippageBps": (0, 100), "shortPeriod": (2, 100), "longPeriod": (3, 150),
              "rsiPeriod": (2, 100), "rsiEntry": (5, 45), "rsiExit": (50, 95)}
    for field, (low, high) in bounds.items():
        value = config[field]
        if isinstance(value, bool) or not isinstance(value, (float, int)) or not math.isfinite(value) or not low <= value <= high:
            raise ValueError("Invalid numeric parameter.")
    for field in ("shortPeriod", "longPeriod", "rsiPeriod"):
        if not isinstance(config[field], int):
            raise ValueError("Indicator periods must be integers.")
    if config["longPeriod"] <= config["shortPeriod"]:
        raise ValueError("Long period must exceed short period.")
    if any(abs(config[field] - rounded(config[field])) > 1e-8 for field in ("capital", "fee")):
        raise ValueError("Capital and commission must use cents.")
    if not isinstance(bars, list) or not 60 <= len(bars) <= 2000:
        raise ValueError("Supply 60 to 2000 daily candles.")
    start, end = date.fromisoformat(config["start"]), date.fromisoformat(config["end"])
    if start.isoformat() != config["start"] or end.isoformat() != config["end"] or start > end:
        raise ValueError("Invalid historical date range.")
    prior = ""
    for bar in bars:
        if not isinstance(bar, dict) or set(bar) != {"time", "open", "high", "low", "close", "volume"}:
            raise ValueError("Invalid candle fields.")
        day = date.fromisoformat(bar["time"])
        if day.isoformat() != bar["time"] or bar["time"] <= prior or not start <= day <= end:
            raise ValueError("Candles must be unique, chronological and within the requested dates.")
        for field in ("open", "high", "low", "close"):
            value = bar[field]
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or not 0.0001 <= value <= 10000000:
                raise ValueError("Invalid OHLC price.")
        if bar["high"] < max(bar["open"], bar["close"], bar["low"]) or bar["low"] > min(bar["open"], bar["close"]):
            raise ValueError("Inconsistent OHLC prices.")
        volume = bar["volume"]
        if volume is not None and (isinstance(volume, bool) or not isinstance(volume, (int, float)) or not math.isfinite(volume) or volume < 0):
            raise ValueError("Invalid volume.")
        prior = bar["time"]
    warmup = config["rsiPeriod"] + 1 if config["strategy"] == "rsi" else config["longPeriod"]
    split = max(60, math.floor(len(bars) * 0.7))
    if config["window"] == "explore":
        bars = bars[:split]
    first = max(warmup, split) if config["window"] == "holdout" else warmup
    if config["window"] == "walk-forward":
        first = max(warmup, 60, len(bars) // 2)
        if len(bars) - first < 60:
            raise ValueError("Walk-forward needs at least 60 bars after the initial warmup window.")
        split = first
    if len(bars) - first < 2:
        raise ValueError("The requested window leaves insufficient data after indicator warmup.")
    return config, bars, first, split


def run_backtest(payload):
    config, bars, first, split = validate(payload)
    close = [bar["close"] for bar in bars]
    signals, indicators = strategy_signals(close, config)
    result = simulate(config, bars, first, signals, indicators, payload["candles"][split - 1]["time"])
    if config["window"] == "walk-forward":
        result["folds"] = []
        for fold in range(3):
            start = first + (len(bars) - first) * fold // 3
            end = first + (len(bars) - first) * (fold + 1) // 3
            # Indicators use the expanding chronological prefix. Each fold
            # starts independently in cash and never uses a later fill.
            evaluated = simulate(config, bars[:end], start, signals[:end], {}, bars[start - 1]["time"])
            result["folds"].append({
                "warmupThrough": bars[start - 1]["time"],
                "start": bars[start]["time"],
                "end": bars[end - 1]["time"],
                "metrics": evaluated["metrics"],
            })
        result["limitations"].append(
            "Walk-forward uses fixed parameters and three sequential test folds. Each fold resets cash and positions. "
            "Headline equity is a continuous run over the same test dates. No parameter fitting is performed."
        )
    return result


def annualized_sharpe(curve, key):
    if any(point[key] <= 0 for point in curve):
        return None
    returns = [current[key] / previous[key] - 1 for previous, current in zip(curve, curve[1:])]
    if len(returns) < 2:
        return None
    deviation = statistics.stdev(returns)
    return statistics.mean(returns) / deviation * math.sqrt(252) if deviation else None


def simulate(config, bars, first, signals, indicators, split_date):
    capital = config["capital"]
    cash, quantity, entry_cost, realized, fees, slippage = capital, 0, 0, 0, 0, 0
    orders, trades, curve = [], [], []
    pending = None
    benchmark_quantity, benchmark_cash = 0, capital
    peak, drawdown = capital, 0

    def fill_price(bar, side):
        return rounded(bar["open"] * (1 + (1 if side == "BUY" else -1) * config["slippageBps"] / 10000), 4)

    def shares(money, price):
        count = max(0, math.floor((money - config["fee"]) / price))
        while count > 0 and rounded(count * price + config["fee"]) > cash:
            count -= 1
        return count

    curve.append({"time": bars[first - 1]["time"], "equity": capital, "benchmark": capital})
    for index in range(first, len(bars)):
        bar = bars[index]
        if index == first:
            benchmark_price = fill_price(bar, "BUY")
            benchmark_quantity = max(0, math.floor((capital - config["fee"]) / benchmark_price))
            while benchmark_quantity and rounded(benchmark_quantity * benchmark_price + config["fee"]) > capital:
                benchmark_quantity -= 1
            benchmark_cash = rounded(capital - rounded(benchmark_quantity * benchmark_price) - config["fee"]) if benchmark_quantity else capital
        if pending is not None:
            order = pending
            pending = None
            side = order["side"]
            price = fill_price(bar, side)
            count = shares(cash * config["sizePercent"] / 100, price) if side == "BUY" else quantity
            gross = rounded(count * price)
            if count <= 0 or (side == "SELL" and rounded(cash + gross - config["fee"]) < 0):
                reason = "Insufficient virtual cash including fees." if side == "BUY" else (
                    "Insufficient cash for exit commission." if count > 0 else "No shares available.")
                order.update(status="rejected", quantity=0, fee=0, reason=reason)
            else:
                if side == "BUY":
                    cash = rounded(cash - gross - config["fee"])
                    quantity = count
                    entry_cost = rounded(gross + config["fee"])
                else:
                    pnl = rounded(gross - config["fee"] - entry_cost)
                    cash = rounded(cash + gross - config["fee"])
                    realized = rounded(realized + pnl)
                    quantity = 0
                    entry_cost = 0
                    order["realizedPnl"] = pnl
                    trades.append(order)
                fees = rounded(fees + config["fee"])
                slippage += abs(price - bar["open"]) * count
                order.update(status="filled", quantity=count, price=price, fee=config["fee"], time=bar["time"], fillIndex=index)
        side = signals[index]
        if side and ((side == "BUY" and quantity == 0) or (side == "SELL" and quantity > 0)):
            order = {"id": f'{config["symbol"]}-{config["strategy"]}-{index}-{side}', "symbol": config["symbol"],
                     "side": side, "signalIndex": index, "signalTime": bar["time"], "quantity": 0, "fee": 0,
                     "status": "canceled" if index == len(bars) - 1 else "queued"}
            if index == len(bars) - 1:
                order["reason"] = "Dataset ended; no next candle open."
            else:
                pending = order
            orders.append(order)
        equity = rounded(cash + quantity * bar["close"])
        peak = max(peak, equity)
        drawdown = max(drawdown, (peak - equity) / peak * 100)
        curve.append({"time": bar["time"], "equity": equity, "benchmark": rounded(benchmark_cash + benchmark_quantity * bar["close"])})
    final = curve[-1]["equity"]
    return {
        "engine": "Python · Pandas + NumPy", "version": 1, "config": config,
        "window": {"kind": config["window"], "firstTradeDate": bars[first]["time"],
                   "lastDate": bars[-1]["time"], "splitDate": split_date},
        "metrics": {"startingEquity": capital, "finalEquity": final,
                    "returnPercent": (final / capital - 1) * 100, "maxDrawdown": drawdown,
                    "executedOrders": sum(order["status"] == "filled" for order in orders),
                    "closedTrades": len(trades),
                    "winRate": sum(order["realizedPnl"] > 0 for order in trades) / len(trades) * 100 if trades else None,
                    "fees": fees, "slippageCost": rounded(slippage), "realizedPnl": realized,
                    "openQuantity": quantity, "buyHoldReturn": (curve[-1]["benchmark"] / capital - 1) * 100,
                    "sharpe": annualized_sharpe(curve, "equity"), "benchmarkSharpe": annualized_sharpe(curve, "benchmark")},
        "orders": orders, "equity": curve, "indicators": indicators, "candles": bars,
        "limitations": [
            "Experimental long-only simulation with whole shares and next-open execution.",
            "Open positions are marked at the final close without forced liquidation.",
            "Buy-and-hold uses all starting capital and the same entry commission and slippage; its final position remains open.",
            "No dividends, taxes, market impact, borrow costs or liquidity constraints.",
            "Parameters must be fixed before holdout testing; repeated testing can overfit.",
            "Annualized Sharpe uses daily equity returns, sample standard deviation, 252 sessions and a zero risk-free rate. Flat series have no Sharpe ratio.",
        ],
    }
