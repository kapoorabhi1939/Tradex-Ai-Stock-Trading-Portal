import copy
import math
from datetime import date, timedelta
import pytest
from backtesting.engine import run_backtest, rounded
from strategies.indicators import averages, rsi


def sample():
    bars = []
    day = date(2025, 1, 2)
    while len(bars) < 320:
        if day.weekday() < 5:
            value = 100 + 15 * math.sin(len(bars) / 11) + len(bars) * 0.015
            bars.append({"time": day.isoformat(), "open": value + 0.2,
                         "high": value + 1, "low": value - 1, "close": value, "volume": 10000})
        day += timedelta(days=1)
    config = {"symbol": "AAPL", "strategy": "sma", "shortPeriod": 10, "longPeriod": 30,
              "rsiPeriod": 14, "rsiEntry": 30, "rsiExit": 60, "capital": 100000,
              "sizePercent": 90, "fee": 1, "slippageBps": 5, "window": "full",
              "start": bars[0]["time"], "end": bars[-1]["time"]}
    return {"config": config, "candles": bars}


@pytest.mark.parametrize("strategy", ["sma", "ema", "rsi"])
def test_real_signals_next_open_fills_and_accounting(strategy):
    payload = sample()
    payload["config"]["strategy"] = strategy
    result = run_backtest(payload)
    assert result["metrics"]["closedTrades"] > 0
    filled = [order for order in result["orders"] if order["status"] == "filled"]
    assert result["metrics"]["fees"] == len(filled)
    assert result["metrics"]["executedOrders"] == len(filled)
    for order in filled:
        assert order["fillIndex"] == order["signalIndex"] + 1
        opening = payload["candles"][order["fillIndex"]]["open"]
        expected = rounded(opening * (1 + (0.0005 if order["side"] == "BUY" else -0.0005)), 4)
        assert order["price"] == expected
        assert order["quantity"] > 0
    assert all(math.isfinite(point["equity"]) and point["equity"] > 0 for point in result["equity"])


@pytest.mark.parametrize("strategy", ["sma", "ema", "rsi"])
def test_future_bars_cannot_change_past_execution(strategy):
    payload = sample()
    payload["config"]["strategy"] = strategy
    original = run_backtest(payload)
    later = copy.deepcopy(payload)
    for bar in later["candles"][220:]:
        for key in ["open", "high", "low", "close"]:
            bar[key] *= 3
    altered = run_backtest(later)
    assert original["equity"][:180] == altered["equity"][:180]
    assert [o for o in original["orders"] if o["signalIndex"] < 219] == [
        o for o in altered["orders"] if o["signalIndex"] < 219]


@pytest.mark.parametrize("window", ["explore", "holdout"])
def test_exploration_and_holdout_are_separate(window):
    payload = sample()
    payload["config"]["window"] = window
    result = run_backtest(payload)
    split = result["window"]["splitDate"]
    assert result["metrics"]["startingEquity"] == 100000
    if window == "explore":
        assert result["window"]["lastDate"] == split
    else:
        assert result["window"]["firstTradeDate"] > split
        assert all(order["signalTime"] > split for order in result["orders"])


def test_flat_data_has_no_fabricated_win_rate():
    payload = sample()
    payload["candles"] = [{**bar, "open": 100, "high": 101, "low": 99, "close": 100} for bar in payload["candles"]]
    result = run_backtest(payload)
    assert result["orders"] == []
    assert result["metrics"]["winRate"] is None
    assert result["metrics"]["sharpe"] is None
    assert result["metrics"]["finalEquity"] == 100000


def test_walk_forward_partitions_test_dates_and_earlier_folds_ignore_later_prices():
    payload = sample()
    payload["config"]["window"] = "walk-forward"
    result = run_backtest(payload)
    assert len(result["folds"]) == 3
    for fold in result["folds"]:
        assert fold["warmupThrough"] < fold["start"] <= fold["end"]
    assert result["folds"][0]["start"] == result["window"]["firstTradeDate"]
    assert result["folds"][2]["end"] == result["window"]["lastDate"]
    assert all(a["end"] == b["warmupThrough"] for a, b in zip(result["folds"], result["folds"][1:]))
    later = copy.deepcopy(payload)
    for bar in later["candles"]:
        if bar["time"] > result["folds"][0]["end"]:
            for key in ("open", "high", "low", "close"):
                bar[key] *= 3
    assert run_backtest(later)["folds"][0] == result["folds"][0]
    assert math.isfinite(result["metrics"]["sharpe"])


@pytest.mark.parametrize("mutation", ["unordered", "nan", "negative", "oversized", "extra", "fractional", "date"])
def test_invalid_inputs_fail(mutation):
    payload = sample()
    if mutation == "unordered":
        payload["candles"][3], payload["candles"][4] = payload["candles"][4], payload["candles"][3]
    elif mutation == "nan":
        payload["candles"][3]["close"] = float("nan")
    elif mutation == "negative":
        payload["config"]["fee"] = -1
    elif mutation == "oversized":
        payload["candles"] = payload["candles"] * 10
    elif mutation == "extra":
        payload["config"]["python"] = "print('never executed')"
    elif mutation == "fractional":
        payload["config"]["longPeriod"] = 30.5
    else:
        payload["config"]["start"] = "2025-02-30"
    with pytest.raises((ValueError, TypeError)):
        run_backtest(payload)


def test_indicators_use_real_numpy_pandas_and_seeded_warmup():
    fast, slow = averages(list(range(1, 61)), 10, 30, True)
    assert math.isnan(fast[8])
    assert fast[9] == 5.5
    assert slow[29] == 15.5
    assert rsi([100] * 30, 14)[-1] == 50

def test_exit_commission_cannot_create_a_negative_cash_balance():
    payload = sample()
    payload["config"].update(sizePercent=100, fee=1000)
    original = run_backtest(payload)
    buy = next(order for order in original["orders"] if order["side"] == "BUY" and order["status"] == "filled")
    for bar in payload["candles"][buy["fillIndex"] + 5:]:
        for field in ["open", "high", "low", "close"]:
            bar[field] = 0.0001
    result = run_backtest(payload)
    assert min(point["equity"] for point in result["equity"]) >= 0
    assert any(order.get("reason") == "Insufficient cash for exit commission." for order in result["orders"])
