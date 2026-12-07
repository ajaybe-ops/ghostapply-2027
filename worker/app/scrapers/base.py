"""Shared scraper primitives.

Rules baked in:
  • honour robots.txt (default on) and skip disallowed hosts;
  • wait 2–4.5 s between requests to the same host, with jitter;
  • identify the bot via User-Agent;
  • never log in, bypass CAPTCHA, or scrape behind an auth wall.
"""

from __future__ import annotations

import asyncio
import random
import re
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx
from bs4 import BeautifulSoup

from app.core.config import settings
from app.core.http import get_http
from app.core.logging import get_logger

logger = get_logger("ghostapply.scrapers")

MAX_DESCRIPTION_CHARS = 20_000


class RobotsDenied(RuntimeError):
    """Raised when robots.txt disallows the request. Callers should skip, not retry."""


def normalize_key_part(value: str) -> str:
    value = value.casefold()
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return value.strip()


def make_dedupe_hash(company: str, title: str, location: str | None) -> str:
    """FNV-1a 64-bit, identical to `dedupeHash` in packages/shared."""
    key = "|".join(
        [normalize_key_part(company), normalize_key_part(title), normalize_key_part(location or "")]
    )
    value = 0xCBF29CE484222325
    for char in key:
        value ^= ord(char)
        value = (value * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return f"{value:016x}"


def clean_html(value: str | None) -> str:
    if not value:
        return ""
    soup = BeautifulSoup(value, "html.parser")
    for tag in soup(["script", "style"]):
        tag.decompose()
    text = soup.get_text(" ", strip=True)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:MAX_DESCRIPTION_CHARS]


def parse_date(value: Any) -> datetime | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, (int, float)):
        try:
            return datetime.fromtimestamp(float(value), tz=timezone.utc)
        except (OverflowError, OSError, ValueError):
            return None
    if isinstance(value, (tuple, time.struct_time)):
        try:
            return datetime(*value[:6], tzinfo=timezone.utc)
        except (TypeError, ValueError):
            return None
    text = str(value).strip()
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except ValueError:
        pass
    try:
        return parsedate_to_datetime(text)
    except (TypeError, ValueError):
        return None


def to_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    match = re.search(r"(\d[\d,.]*)", str(value))
    if not match:
        return None
    raw = match.group(1).replace(",", "")
    try:
        number = float(raw)
    except ValueError:
        return None
    lowered = str(value).lower()
    if "k" in lowered:
        number *= 1_000
    return int(number)


def parse_salary_range(text: str | None) -> tuple[int | None, int | None]:
    if not text:
        return None, None
    numbers = re.findall(r"\$?\s*(\d[\d,.]*)\s*[kK]?", text)
    values = []
    for raw in numbers:
        cleaned = raw.replace(",", "")
        try:
            value = float(cleaned)
        except ValueError:
            continue
        suffix_k = re.search(rf"{re.escape(raw)}\s*[kK]", text)
        if suffix_k:
            value *= 1_000
        values.append(int(value))
    if not values:
        return None, None
    if len(values) == 1:
        return values[0], None
    return min(values), max(values)


EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def extract_email(text: str | None) -> str | None:
    if not text:
        return None
    match = EMAIL_RE.search(text)
    return match.group(0).lower() if match else None


def detect_ats(url: str | None, apply_email: str | None = None) -> str:
    if apply_email:
        return "email"
    host = (urlparse(url or "").hostname or "").lower()
    if "greenhouse.io" in host:
        return "greenhouse"
    if "lever.co" in host:
        return "lever"
    if "workable.com" in host:
        return "workable"
    return "unknown"


@dataclass(slots=True)
class NormalizedJob:
    source: str
    external_id: str | None
    company: str
    title: str
    location: str | None
    remote: bool
    description: str
    url: str
    apply_url: str | None = None
    apply_email: str | None = None
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str = "USD"
    tags: list[str] = field(default_factory=list)
    posted_at: datetime | None = None
    raw: dict[str, Any] = field(default_factory=dict)

    def to_row(self) -> dict[str, Any]:
        apply_email = self.apply_email or extract_email(self.description)
        apply_url = self.apply_url or self.url
        return {
            "source": self.source,
            "external_id": self.external_id,
            "company": self.company.strip()[:200],
            "title": self.title.strip()[:240],
            "location": (self.location or "").strip()[:200] or None,
            "remote": self.remote,
            "salary_min": self.salary_min,
            "salary_max": self.salary_max,
            "currency": (self.currency or "USD")[:8],
            "description": self.description or self.title,
            "url": self.url,
            "apply_url": apply_url,
            "apply_email": apply_email,
            "ats_type": detect_ats(apply_url, apply_email),
            "tags": sorted({t.strip()[:40] for t in self.tags if t and t.strip()})[:30],
            "posted_at": self.posted_at.isoformat() if self.posted_at else None,
            "dedupe_hash": make_dedupe_hash(self.company, self.title, self.location),
            "raw": self.raw,
        }


class PoliteClient:
    """Rate-limited, robots-aware GET client."""

    def __init__(self) -> None:
        self._robots: dict[str, RobotFileParser | None] = {}
        self._locks: dict[str, asyncio.Lock] = {}
        self._last_request: dict[str, float] = {}

    async def _robots_for(self, host: str) -> RobotFileParser | None:
        if host in self._robots:
            return self._robots[host]
        parser: RobotFileParser | None = None
        try:
            response = await get_http().get(f"https://{host}/robots.txt", timeout=10)
            if response.status_code == 200:
                parser = RobotFileParser()
                parser.parse(response.text.splitlines())
            else:
                parser = None  # no robots.txt → allow
        except httpx.HTTPError as exc:
            logger.warning("robots.txt fetch failed for %s (%s); allowing", host, exc)
            parser = None
        self._robots[host] = parser
        return parser

    async def allowed(self, url: str) -> bool:
        if not settings.respect_robots_txt:
            return True
        host = (urlparse(url).hostname or "").lower()
        if not host:
            return False
        parser = await self._robots_for(host)
        if parser is None:
            return True
        return parser.can_fetch(settings.scrape_user_agent, url)

    async def _throttle(self, host: str) -> None:
        lock = self._locks.setdefault(host, asyncio.Lock())
        async with lock:
            gap = random.uniform(settings.scrape_min_delay_ms, settings.scrape_max_delay_ms) / 1000
            elapsed = time.monotonic() - self._last_request.get(host, 0.0)
            if elapsed < gap:
                await asyncio.sleep(gap - elapsed)
            self._last_request[host] = time.monotonic()

    async def get(self, url: str, **kwargs: Any) -> httpx.Response:
        host = (urlparse(url).hostname or "").lower()
        if not await self.allowed(url):
            raise RobotsDenied(f"robots.txt disallows {url} for {settings.scrape_user_agent}")
        await self._throttle(host)
        response = await get_http().get(url, **kwargs)
        response.raise_for_status()
        return response

    async def get_json(self, url: str, **kwargs: Any) -> Any:
        response = await self.get(url, **kwargs)
        return response.json()

    async def get_text(self, url: str, **kwargs: Any) -> str:
        response = await self.get(url, **kwargs)
        return response.text


def require_fields(company: str | None, title: str | None, url: str | None) -> bool:
    return bool(company and title and url and str(url).startswith("http"))


__all__ = [
    "NormalizedJob",
    "PoliteClient",
    "RobotsDenied",
    "clean_html",
    "detect_ats",
    "extract_email",
    "make_dedupe_hash",
    "parse_date",
    "parse_salary_range",
    "require_fields",
    "to_int",
]
