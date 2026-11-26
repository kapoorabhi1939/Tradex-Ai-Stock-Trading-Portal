"""Signals are known only after the current candle closes."""
import numpy as np
from .indicators import averages, rsi


def strategy_signals(close, config):
    strategy = config["strategy"]
    if strategy == "rsi":
        strength = rsi(close, config["rsiPeriod"])
        result = [None] * len(close)
        for index in range(config["rsiPeriod"] + 1, len(close)):
            # Enter when RSI recovers above the oversold threshold.
            if strength[index - 1] <= config["rsiEntry"] < strength[index]:
                result[index] = "BUY"
            elif strength[index - 1] < config["rsiExit"] <= strength[index]:
                result[index] = "SELL"
        return result, {"rsi": [None if np.isnan(v) else float(v) for v in strength]}

    fast, slow = averages(close, config["shortPeriod"], config["longPeriod"], strategy == "ema")
    result = [None] * len(close)
    for index in range(config["longPeriod"], len(close)):
        if fast[index - 1] <= slow[index - 1] and fast[index] > slow[index]:
            result[index] = "BUY"
        elif fast[index - 1] >= slow[index - 1] and fast[index] < slow[index]:
            result[index] = "SELL"
    return result, {
        "fast": [None if np.isnan(v) else float(v) for v in fast],
        "slow": [None if np.isnan(v) else float(v) for v in slow],
    }
