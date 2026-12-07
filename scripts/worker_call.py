#!/usr/bin/env python3
"""Call the GhostApply worker with a valid HMAC signature.

Used by GitHub Actions because the scrape/autopilot run outlives a Vercel
Hobby function (60 s). Stdlib only — no pip install needed on the runner.

Usage:
    python scripts/worker_call.py /v1/autopilot --body '{"digest":true}'
    python scripts/worker_call.py /v1/scrape --warm 6

Env:
    WORKER_BASE_URL         https://ghostapply-worker.onrender.com
    WORKER_SHARED_SECRET    same value as the Vercel app
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.request


def warm(base_url: str, attempts: int) -> None:
    """Render free services sleep; poll /health until awake."""
    for attempt in range(1, attempts + 1):
        try:
            with urllib.request.urlopen(f"{base_url}/health", timeout=20) as response:
                if response.status == 200:
                    print(f"worker awake after {attempt} attempt(s)")
                    return
        except Exception as exc:  # noqa: BLE001
            print(f"warm-up {attempt}/{attempts}: {exc}")
            time.sleep(10)
    raise SystemExit("worker did not wake up in time")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("path", help="e.g. /v1/autopilot")
    parser.add_argument("--body", default="{}", help="JSON body")
    parser.add_argument("--warm", type=int, default=0, help="poll /health N times first")
    parser.add_argument("--timeout", type=int, default=1800)
    args = parser.parse_args()

    base = os.environ.get("WORKER_BASE_URL", "").rstrip("/")
    secret = os.environ.get("WORKER_SHARED_SECRET", "")
    if not base or not secret:
        print("WORKER_BASE_URL and WORKER_SHARED_SECRET must be set", file=sys.stderr)
        return 2

    if args.warm:
        warm(base, args.warm)

    payload = args.body.encode()
    timestamp = str(int(time.time()))
    signature = hmac.new(
        secret.encode(), timestamp.encode() + b"." + payload, hashlib.sha256
    ).hexdigest()

    request = urllib.request.Request(
        f"{base}{args.path}",
        data=payload,
        method="POST",
        headers={
            "content-type": "application/json",
            "x-worker-timestamp": timestamp,
            "x-worker-signature": signature,
        },
    )

    try:
        with urllib.request.urlopen(request, timeout=args.timeout) as response:
            body = response.read().decode()
            print(body[:20_000])
            return 0
    except urllib.error.HTTPError as exc:
        print(exc.read().decode()[:4000], file=sys.stderr)
        return 1
    except Exception as exc:  # noqa: BLE001
        print(str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
