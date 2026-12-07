"""ATS URL parsing + tier selection.

Tier A (direct POST) is best-effort: ATS vendors change endpoints and often
require CSRF tokens or CAPTCHAs. Any Tier A failure is downgraded to Tier C or
manual — we never try to defeat a bot check.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

from app.core.config import settings

GREENHOUSE_RE = re.compile(r"/(?P<board>[^/]+)/jobs/(?P<job>\d+)")
LEVER_RE = re.compile(r"/(?P<org>[^/]+)/(?P<job>[0-9a-f-]{16,})")
WORKABLE_RE = re.compile(r"/accounts/(?P<account>[^/]+)/jobs/(?P<job>[A-Z0-9]+)", re.I)
WORKABLE_ALT_RE = re.compile(r"/(?P<account>[^/]+)/j/(?P<job>[A-Z0-9]+)", re.I)


def detect_ats(url: str | None) -> str:
    host = (urlparse(url or "").hostname or "").lower()
    if "greenhouse.io" in host:
        return "greenhouse"
    if "lever.co" in host:
        return "lever"
    if "workable.com" in host:
        return "workable"
    return "unknown"


def greenhouse_parts(url: str) -> tuple[str, str] | None:
    match = GREENHOUSE_RE.search(urlparse(url).path)
    return (match.group("board"), match.group("job")) if match else None


def lever_parts(url: str) -> tuple[str, str] | None:
    match = LEVER_RE.search(urlparse(url).path)
    return (match.group("org"), match.group("job")) if match else None


def workable_parts(url: str) -> tuple[str, str] | None:
    path = urlparse(url).path
    match = WORKABLE_RE.search(path) or WORKABLE_ALT_RE.search(path)
    return (match.group("account"), match.group("job")) if match else None


def choose_tier(job: dict[str, Any]) -> str:
    if job.get("apply_email"):
        return "B" if settings.tier_b_enabled else "manual"
    url = job.get("apply_url") or job.get("url") or ""
    ats = detect_ats(url)
    if ats != "unknown":
        if settings.tier_a_enabled and settings.apply_allowlist:
            allowed = any(domain in (urlparse(url).hostname or "") for domain in settings.allowlist)
            if not allowed:
                return "manual"
        if settings.tier_a_enabled:
            return "A"
        if settings.tier_c_enabled and host_is_tier_c(url):
            return "C"
    return "manual"


def host_is_tier_c(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(host.endswith(domain) for domain in settings.allowed_tier_c_domains)
