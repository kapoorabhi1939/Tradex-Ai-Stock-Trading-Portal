"""Container-only smoke test using synthetic prices and no network or secrets."""
import json
import math
import subprocess
from datetime import date, timedelta

bars = []
day = date(2025, 1, 2)
while len(bars) < 320:
    if day.weekday() < 5:
        price = 100 + 15 * math.sin(len(bars) / 11) + len(bars) * 0.015
        bars.append({"time": day.isoformat(), "open": price + 0.2,
                     "high": price + 1, "low": price - 1, "close": price, "volume": 10000})
    day += timedelta(days=1)

for strategy in ("sma", "ema", "rsi"):
    for window in ("full", "holdout"):
        config = {"symbol": "AAPL", "strategy": strategy, "shortPeriod": 10, "longPeriod": 30,
                  "rsiPeriod": 14, "rsiEntry": 30, "rsiExit": 60, "capital": 100000,
                  "sizePercent": 90, "fee": 1, "slippageBps": 5, "window": window,
                  "start": bars[0]["time"], "end": bars[-1]["time"]}
        process = subprocess.run(
            ["/opt/venv/bin/python", "-I", "-B", "/app/python/runner.py"],
            input=json.dumps({"config": config, "candles": bars}), text=True,
            capture_output=True, timeout=16, check=True,
        )
        result = json.loads(process.stdout)
        assert result["engine"] == "Python · Pandas + NumPy"
        assert result["config"] == config
        assert len(result["equity"]) > 2
        assert result["metrics"]["closedTrades"] > 0
        assert all(math.isfinite(point["equity"]) for point in result["equity"])
        print(f"PASS original Python engine: {strategy}/{window}")

invalid = subprocess.run(
    ["/opt/venv/bin/python", "-I", "-B", "/app/python/runner.py"],
    input='{"config":{"strategy":"untrusted-code"},"candles":[]}', text=True,
    capture_output=True, timeout=16,
)
assert invalid.returncode == 2
assert json.loads(invalid.stdout)["error"]
print("PASS invalid strategy rejected")
