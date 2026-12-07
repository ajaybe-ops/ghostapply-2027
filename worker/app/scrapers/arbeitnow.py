"""Arbeitnow — https://www.arbeitnow.com/api/job-board-api (public, free)."""

from __future__ import annotations

from typing import Any

from app.scrapers.base import (
    NormalizedJob,
    PoliteClient,
    clean_html,
    parse_date,
    require_fields,
)

API = "https://www.arbeitnow.com/api/job-board-api"


async def scrape(client: PoliteClient, limit: int = 200) -> list[NormalizedJob]:
    payload: Any = await client.get_json(API)
    jobs = payload.get("data", []) if isinstance(payload, dict) else []
    results: list[NormalizedJob] = []
    for item in jobs:
        company = item.get("company_name")
        title = item.get("title")
        url = item.get("url")
        if not require_fields(company, title, url):
            continue
        results.append(
            NormalizedJob(
                source="arbeitnow",
                external_id=item.get("slug"),
                company=company,
                title=title,
                location=item.get("location") or None,
                remote=bool(item.get("remote")),
                description=clean_html(item.get("description")),
                url=url,
                apply_url=url,
                tags=[str(t) for t in (item.get("tags") or [])]
                + [str(t) for t in (item.get("job_types") or [])],
                posted_at=parse_date(item.get("created_at")),
                raw={"slug": item.get("slug")},
            )
        )
        if len(results) >= limit:
            break
    return results
