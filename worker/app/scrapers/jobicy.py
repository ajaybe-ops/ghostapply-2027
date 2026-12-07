"""Jobicy — https://jobicy.com/api/v2/remote-jobs (public, free)."""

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

API = "https://jobicy.com/api/v2/remote-jobs"


async def scrape(client: PoliteClient, limit: int = 200) -> list[NormalizedJob]:
    payload: Any = await client.get_json(API, params={"count": min(limit, 50)})
    jobs = payload.get("jobs", []) if isinstance(payload, dict) else []
    results: list[NormalizedJob] = []
    for item in jobs:
        company = item.get("companyName")
        title = item.get("jobTitle")
        url = item.get("url")
        if not require_fields(company, title, url):
            continue
        results.append(
            NormalizedJob(
                source="jobicy",
                external_id=str(item.get("id")) if item.get("id") else None,
                company=company,
                title=title,
                location=item.get("jobGeo") or "Remote",
                remote=True,
                description=clean_html(item.get("jobDescription") or item.get("jobExcerpt")),
                url=url,
                apply_url=url,
                salary_min=to_int(item.get("annualSalaryMin")),
                salary_max=to_int(item.get("annualSalaryMax")),
                currency=str(item.get("salaryCurrency") or "USD"),
                tags=[str(t) for t in (item.get("jobIndustry") or [])]
                + [str(item.get("jobLevel") or "")],
                posted_at=parse_date(item.get("pubDate")),
                raw={"id": item.get("id")},
            )
        )
        if len(results) >= limit:
            break
    return results
