"""Himalayas — https://himalayas.app/jobs/api (public; optional free key).

The public endpoint occasionally changes shape, so the mapper is deliberately
tolerant: it accepts camelCase or snake_case and either a `jobs` or `data` key.
"""

from __future__ import annotations

from typing import Any

from app.core.config import settings
from app.scrapers.base import (
    NormalizedJob,
    PoliteClient,
    clean_html,
    parse_date,
    require_fields,
    to_int,
)

API = "https://himalayas.app/jobs/api"


def _first(item: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        value = item.get(key)
        if value not in (None, "", []):
            return value
    return None


async def scrape(client: PoliteClient, limit: int = 200) -> list[NormalizedJob]:
    params: dict[str, Any] = {"limit": min(limit, 100), "offset": 0}
    if settings.himalayas_api_key:
        params["key"] = settings.himalayas_api_key
    payload: Any = await client.get_json(API)
    jobs = payload.get("jobs") or payload.get("data") or [] if isinstance(payload, dict) else []
    results: list[NormalizedJob] = []
    for item in jobs:
        if not isinstance(item, dict):
            continue
        company = _first(item, "companyName", "company_name", "company")
        title = _first(item, "title", "jobTitle", "position")
        url = _first(item, "applicationLink", "application_link", "url", "guid")
        if not require_fields(company, title, url):
            continue
        restrictions = _first(item, "locationRestrictions", "location_restrictions")
        location = ", ".join(str(x) for x in restrictions) if isinstance(restrictions, list) else restrictions
        results.append(
            NormalizedJob(
                source="himalayas",
                external_id=str(_first(item, "id", "guid") or "") or None,
                company=company,
                title=title,
                location=location or "Remote",
                remote=True,
                description=clean_html(_first(item, "description", "jobDescription")),
                url=url,
                apply_url=url,
                salary_min=to_int(_first(item, "minSalary", "salary_min")),
                salary_max=to_int(_first(item, "maxSalary", "salary_max")),
                currency=str(_first(item, "currency") or "USD"),
                tags=[str(t) for t in (_first(item, "categories", "tags") or [])],
                posted_at=parse_date(_first(item, "pubDate", "published_at", "created_at")),
                raw={"id": _first(item, "id")},
            )
        )
        if len(results) >= limit:
            break
    return results
