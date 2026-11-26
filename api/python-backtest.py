"""Signed internal compute only. No user code, database writes or provider access."""
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler

for _key in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[_key] = "1"
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python"))
_gate = threading.BoundedSemaphore(1)  # Instance-local only, not a distributed admission lock.
_DEV = "https://xukxyovhsfwpqpzlhsml.supabase.co"
_PROJECT = "prj_FCgBllfRfhPVeMSJdEhlJoRf565x"


def verify_request(raw, headers, env=None, now=None):
    env = os.environ if env is None else env
    if (env.get("TRADEX_INTERNAL_TESTING") != "true" or env.get("VERCEL") != "1"
            or env.get("VERCEL_ENV") != "preview" or env.get("VERCEL_PROJECT_ID") != _PROJECT
            or env.get("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/") != _DEV):
        raise PermissionError("Internal compute disabled")
    secret = env.get("TRADEX_PYTHON_WORKER_SECRET", "")
    stamp, nonce, signature = (headers.get(k, "") for k in
                              ("x-tradex-time", "x-tradex-nonce", "x-tradex-signature"))
    if len(secret) < 32 or not re.fullmatch(r"[0-9]{10}", stamp) or not re.fullmatch(r"[a-f0-9-]{36}", nonce):
        raise PermissionError("Invalid compute authorization")
    if abs((time.time() if now is None else now) - int(stamp)) > 30:
        raise PermissionError("Expired compute authorization")
    expected = hmac.new(secret.encode(), (stamp + "." + nonce + ".").encode() + raw, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        raise PermissionError("Invalid compute authorization")
    value = json.loads(raw, parse_constant=lambda _: (_ for _ in ()).throw(ValueError()))
    if not isinstance(value, dict) or set(value) != {"userId", "config", "candles"}:
        raise ValueError("Invalid compute payload")
    users = {item.strip() for item in env.get("TRADEX_INTERNAL_TEST_USER_IDS", "").split(",")}
    if value["userId"] not in users or not re.fullmatch(r"[a-f0-9-]{36}", str(value["userId"])):
        raise PermissionError("Account is not approved")
    return {"config": value["config"], "candles": value["candles"]}


class handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass  # Never log a body, signature or private user ID.

    def _reply(self, status, value):
        wire = json.dumps(value, allow_nan=False, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.end_headers()
        self.wfile.write(wire)

    def do_GET(self):
        self._reply(404, {"error": "Not found"})

    def do_POST(self):
        acquired = False
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size <= 0 or size > 600000 or self.headers.get_content_type() != "application/json":
                self._reply(400, {"error": "Invalid compute request"})
                return
            raw = self.rfile.read(size)
            payload = verify_request(raw, self.headers)
            acquired = _gate.acquire(blocking=False)
            if not acquired:
                self._reply(429, {"error": "Compute capacity busy"})
                return
            from backtesting.engine import run_backtest
            result = run_backtest(payload)
            if len(json.dumps(result).encode()) > 2000000:
                raise ValueError("Output exceeds limit")
            self._reply(200, result)
        except PermissionError:
            self._reply(401, {"error": "Compute authorization required"})
        except (ValueError, TypeError, KeyError, OverflowError):
            self._reply(400, {"error": "Invalid strategy settings or candles"})
        except Exception:
            self._reply(503, {"error": "Python compute unavailable"})
        finally:
            if acquired:
                _gate.release()
