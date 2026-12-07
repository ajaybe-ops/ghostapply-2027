from __future__ import annotations

import pytest

from app.apply.ats import choose_tier, detect_ats, greenhouse_parts, lever_parts, workable_parts
from app.services.imap_sync import classify


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("https://boards.greenhouse.io/acme/jobs/123456", "greenhouse"),
        ("https://job-boards.greenhouse.io/acme/jobs/123456", "greenhouse"),
        ("https://jobs.lever.co/acme/1234abcd-1234-abcd-1234-abcdef123456", "lever"),
        ("https://apply.workable.com/acme/j/ABCD1234/", "workable"),
        ("https://example.com/careers/1", "unknown"),
    ],
)
def test_detect_ats(url: str, expected: str) -> None:
    assert detect_ats(url) == expected


def test_url_parts() -> None:
    assert greenhouse_parts("https://boards.greenhouse.io/acme/jobs/123456") == ("acme", "123456")
    assert lever_parts("https://jobs.lever.co/acme/1234abcd-1234-abcd-1234-abcdef123456") == (
        "acme",
        "1234abcd-1234-abcd-1234-abcdef123456",
    )
    assert workable_parts("https://apply.workable.com/acme/j/ABCD1234/") == ("acme", "ABCD1234")


def test_choose_tier_email_first() -> None:
    job = {"apply_email": "jobs@acme.com", "apply_url": "https://boards.greenhouse.io/acme/jobs/1"}
    assert choose_tier(job) == "B"


def test_choose_tier_ats() -> None:
    job = {"apply_url": "https://jobs.lever.co/acme/1234abcd-1234-abcd-1234-abcdef123456"}
    assert choose_tier(job) == "A"


def test_choose_tier_unknown() -> None:
    assert choose_tier({"apply_url": "https://example.com/jobs/1"}) == "manual"


def test_classify_rejection() -> None:
    assert classify("Update on your application", "Unfortunately we are not moving forward.") == "rejected"


def test_classify_interview() -> None:
    assert classify("Interview availability", "Could we schedule a call next week?") == "interview"


def test_classify_receipt() -> None:
    assert classify("Thanks for applying", "We received your application.") == "viewed"


def test_classify_unknown() -> None:
    assert classify("Newsletter", "Our monthly product update") is None
