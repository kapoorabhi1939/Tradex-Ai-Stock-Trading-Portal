"""Offline signed-worker tests. No remote services or provider requests."""
import hashlib
import hmac
import importlib.util
import json
from pathlib import Path
import uuid
import pytest

spec = importlib.util.spec_from_file_location("tradex_hosted", Path(__file__).resolve().parents[2] / "api/python-backtest.py")
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)
UID = "11111111-1111-4111-8111-111111111111"
ENV = {"TRADEX_INTERNAL_TESTING": "true", "VERCEL": "1", "VERCEL_ENV": "preview",
       "VERCEL_PROJECT_ID": "prj_FCgBllfRfhPVeMSJdEhlJoRf565x",
       "NEXT_PUBLIC_SUPABASE_URL": "https://xukxyovhsfwpqpzlhsml.supabase.co",
       "TRADEX_INTERNAL_TEST_USER_IDS": UID, "TRADEX_PYTHON_WORKER_SECRET": "isolated-local-worker-test-secret-0001"}


def signed(value):
    raw = json.dumps(value).encode()
    stamp, nonce = "1806000000", str(uuid.uuid4())
    signature = hmac.new(ENV["TRADEX_PYTHON_WORKER_SECRET"].encode(), (stamp + "." + nonce + ".").encode() + raw, hashlib.sha256).hexdigest()
    return raw, {"x-tradex-time": stamp, "x-tradex-nonce": nonce, "x-tradex-signature": signature}


def test_signed_worker_accepts_only_explicit_server_context():
    value = {"userId": UID, "config": {}, "candles": []}
    raw, headers = signed(value)
    assert worker.verify_request(raw, headers, ENV, 1806000000) == {"config": {}, "candles": []}
    for change in ({"VERCEL_ENV": "production"}, {"VERCEL_PROJECT_ID": "wrong"},
                   {"NEXT_PUBLIC_SUPABASE_URL": "https://other.supabase.co"}, {"TRADEX_INTERNAL_TEST_USER_IDS": ""},
                   {"TRADEX_PYTHON_WORKER_SECRET": ""}):
        with pytest.raises(PermissionError):
            worker.verify_request(raw, headers, {**ENV, **change}, 1806000000)


def test_worker_rejects_tampered_expired_missing_and_foreign_requests():
    raw, headers = signed({"userId": UID, "config": {}, "candles": []})
    for body, auth, now in ((raw + b" ", headers, 1806000000), (raw, {}, 1806000000),
                            (raw, headers, 1806000031), (raw, headers, 1805999969)):
        with pytest.raises(PermissionError):
            worker.verify_request(body, auth, ENV, now)
    body, auth = signed({"userId": str(uuid.uuid4()), "config": {}, "candles": []})
    with pytest.raises(PermissionError):
        worker.verify_request(body, auth, ENV, 1806000000)
