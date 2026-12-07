from __future__ import annotations

from app.core.security import sign_request, verify_request

SECRET = "test-secret"


def test_valid_signature_accepted() -> None:
    body = b'{"user_id":"abc"}'
    timestamp, signature = sign_request(SECRET, body)
    assert verify_request(SECRET, timestamp, signature, body)


def test_tampered_body_rejected() -> None:
    body = b'{"user_id":"abc"}'
    timestamp, signature = sign_request(SECRET, body)
    assert not verify_request(SECRET, timestamp, signature, b'{"user_id":"evil"}')


def test_wrong_secret_rejected() -> None:
    body = b"payload"
    timestamp, signature = sign_request(SECRET, body)
    assert not verify_request("other", timestamp, signature, body)


def test_expired_timestamp_rejected() -> None:
    body = b"payload"
    timestamp, signature = sign_request(SECRET, body, timestamp=1_000_000)
    assert not verify_request(SECRET, timestamp, signature, body, now=1_100_000)


def test_future_timestamp_rejected() -> None:
    body = b"payload"
    timestamp, signature = sign_request(SECRET, body, timestamp=2_000_000)
    assert not verify_request(SECRET, timestamp, signature, body, now=1_000_000)
