"""Causal indicators. EMA is seeded with the initial simple average."""
import numpy as np
import pandas as pd


def averages(close, short, long, exponential=False):
    values = pd.Series(close, dtype="float64")
    if not exponential:
        return values.rolling(short).mean().to_numpy(), values.rolling(long).mean().to_numpy()

    def seeded(period):
        result = np.full(len(values), np.nan)
        if len(values) >= period:
            result[period - 1] = sum(close[:period]) / period
            alpha = 2 / (period + 1)
            for index in range(period, len(values)):
                result[index] = close[index] * alpha + result[index - 1] * (1 - alpha)
        return result

    return seeded(short), seeded(long)


def rsi(close, period):
    values = np.asarray(close, dtype=float)
    result = np.full(len(values), np.nan)
    if len(values) <= period:
        return result
    delta = np.diff(values)
    gain = np.maximum(delta, 0)
    loss = np.maximum(-delta, 0)
    up, down = gain[:period].mean(), loss[:period].mean()
    result[period] = 50 if up == down == 0 else 100 if down == 0 else 100 - 100 / (1 + up / down)
    for index in range(period + 1, len(values)):
        up = (up * (period - 1) + gain[index - 1]) / period
        down = (down * (period - 1) + loss[index - 1]) / period
        result[index] = 50 if up == down == 0 else 100 if down == 0 else 100 - 100 / (1 + up / down)
    return result
