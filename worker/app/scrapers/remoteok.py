"""RemoteOK — https://remoteok.com/api (public JSON, no key)."""

from __future__ import annotations

from typing import Any

from app.scrapers.base import (
    NormalizedJob,
    PoliteClient,
    clean_html,
    parse_date,
    require_fields,
    to_int,
)

API = "https://remoteok.com/api"


async def scrape(client: PoliteClient, limit: int = 200) -> list[NormalizedJob]:
    payload: Any = await client.get_json(API)
    if not isinstance(payload, list):
        return []
    results: list[NormalizedJob] = []
    for item in payload:
        if not isinstance(item, dict):
            continue
        # The first element is a legal notice, not a job.
        if "legal" in item or not item.get("position"):
            continue
        company = item.get("company")
        title = item.get("position")
        url = item.get("url") or item.get("apply_url")
        if not require_fields(company, title, url):
            continue
        results.append(
            NormalizedJob(
                source="remoteok",
                external_id=str(item.get("id")) if item.get("id") else None,
                company=company,
                title=title,
                location=item.get("location") or "Remote",
                remote=True,
                description=clean_html(item.get("description")),
                url=url,
                apply_url=item.get("apply_url") or url,
                salary_min=to_int(item.get("salary_min")),
                salary_max=to_int(item.get("salary_max")),
                tags=[str(t) for t in (item.get("tags") or [])],
                posted_at=parse_date(item.get("date")),
                raw={"id": item.get("id"), "slug": item.get("slug")},
            )
        )
        if len(results) >= limit:
            break
    return results
