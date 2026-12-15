"""Private bounded JSON protocol. No dynamic code, file names or network inputs."""
import json
import os
from pathlib import Path
import sys

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
if sys.platform != "win32":
    import resource
    resource.setrlimit(resource.RLIMIT_CPU, (12, 12))
    resource.setrlimit(resource.RLIMIT_AS, (768 * 1024 ** 2, 768 * 1024 ** 2))
    resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
sys.path.insert(0, str(Path(__file__).resolve().parent))

if __name__ == "__main__":
    try:
        wire = sys.stdin.buffer.read(600_001)
        if len(wire) > 600_000:
            raise ValueError("Input exceeds the local compute limit.")
        from backtesting.engine import run_backtest
        result = run_backtest(json.loads(wire))
        print(json.dumps(result, allow_nan=False, separators=(",", ":")))
    except (ValueError, TypeError, KeyError, OverflowError):
        print(json.dumps({"error": "Invalid strategy settings or historical candles."}))
        sys.exit(2)
    except Exception:
        print(json.dumps({"error": "The Python calculation could not complete."}))
        sys.exit(1)
