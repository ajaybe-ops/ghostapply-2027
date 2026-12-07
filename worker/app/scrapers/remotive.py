"""Remotive — https://remotive.com/api/remote-jobs (public, free)."""

from __future__ import annotations

from typing import Any

from app.scrapers.base import (
    NormalizedJob,
    PoliteClient,
    clean_html,
    parse_date,
    parse_salary_range,
    require_fields,
)

API = "https://remotive.com/api/remote-jobs"


async def scrape(client: PoliteClient, limit: int = 200) -> list[NormalizedJob]:
    payload: Any = await client.get_json(API, params={"limit": min(limit, 200)})
    jobs = payload.get("jobs", []) if isinstance(payload, dict) else []
    results: list[NormalizedJob] = []
    for item in jobs:
        company = item.get("company_name")
        title = item.get("title")
        url = item.get("url")
        if not require_fields(company, title, url):
            continue
        salary_min, salary_max = parse_salary_range(item.get("salary"))
        results.append(
            NormalizedJob(
                source="remotive",
                external_id=str(item.get("id")) if item.get("id") else None,
                company=company,
                title=title,
                location=item.get("candidate_required_location") or "Remote",
                remote=True,
                description=clean_html(item.get("description")),
                url=url,
                apply_url=url,
                salary_min=salary_min,
                salary_max=salary_max,
                tags=[str(t) for t in (item.get("tags") or [])],
                posted_at=parse_date(item.get("publication_date")),
                raw={"id": item.get("id"), "job_type": item.get("job_type")},
            )
        )
    return results[:limit]
