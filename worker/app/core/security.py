"""Bearer/HMAC helpers shared with the Next.js `lib/worker.ts` client.

Scheme
------
headers:
  x-worker-timestamp: <unix seconds>
  x-worker-signature: hex(hmac_sha256(secret, f"{timestamp}.{raw_body}"))

A request is accepted only if the timestamp is within ±300 s and the signature
matches in constant time. This keeps the worker off the public internet even if
its URL leaks.
"""

from __future__ import annotations

import hashlib
import hmac
import time

MAX_SKEW_SECONDS = 300


def _sign(secret: str, timestamp: str, body: bytes) -> str:
    message = timestamp.encode() + b"." + body
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def sign_request(secret: str, body: bytes, timestamp: int | None = None) -> tuple[str, str]:
    """Return (timestamp, signature). Used by tests and internal clients."""
    ts = str(timestamp if timestamp is not None else int(time.time()))
    return ts, _sign(secret, ts, body)


def verify_request(
    secret: str,
    timestamp: str | None,
    signature: str | None,
    body: bytes,
    *,
    now: int | None = None,
    max_skew: int = MAX_SKEW_SECONDS,
) -> bool:
    if not secret or not timestamp or not signature:
        return False
    try:
        ts = int(timestamp)
    except (TypeError, ValueError):
        return False
    current = int(time.time()) if now is None else now
    if abs(current - ts) > max_skew:
        return False
    expected = _sign(secret, timestamp, body)
    return hmac.compare_digest(expected, signature)
