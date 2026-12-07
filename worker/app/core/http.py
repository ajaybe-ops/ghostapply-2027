"""One shared httpx.AsyncClient for every outbound call (AI, scrapers, email)."""

from __future__ import annotations

import httpx

from app.core.config import settings

_client: httpx.AsyncClient | None = None


def get_http() -> httpx.AsyncClient:
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient(
            timeout=httpx.Timeout(settings.ai_timeout_seconds, connect=10.0),
            headers={"User-Agent": settings.scrape_user_agent},
            follow_redirects=True,
        )
    return _client


async def close_http() -> None:
    global _client
    if _client is not None and not _client.is_closed:
        await _client.aclose()
    _client = None
