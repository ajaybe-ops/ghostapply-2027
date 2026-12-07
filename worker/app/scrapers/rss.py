"""RSS adapter (We Work Remotely by default).

Feedparser is synchronous; the XML is fetched through PoliteClient first so the
same robots + rate-limit rules apply.
"""

from __future__ import annotations

import re

import feedparser

from app.core.config import settings
from app.scrapers.base import (
    NormalizedJob,
    PoliteClient,
    clean_html,
    parse_date,
    require_fields,
)

TITLE_PREFIX = re.compile(r"^(?P<company>[^:]{2,80}):\s*(?P<title>.+)$")


async def scrape(client: PoliteClient, limit: int = 200) -> list[NormalizedJob]:
    results: list[NormalizedJob] = []
    for feed_url in settings.feeds:
        try:
            xml = await client.get_text(feed_url)
        except Exception:
            continue
        feed = feedparser.parse(xml)
        for entry in feed.entries:
            raw_title = str(entry.get("title", "")).strip()
            if not raw_title:
                continue
            company = str(entry.get("author", "")).strip()
            title = raw_title
            prefix = TITLE_PREFIX.match(raw_title)
            if prefix:
                company = prefix.group("company").strip()
                title = prefix.group("title").strip()
            url = str(entry.get("link", "")).strip()
            if not company or not require_fields(company, title, url):
                continue
            tags = [str(t.get("term", "")) for t in entry.get("tags", []) if isinstance(t, dict)]
            results.append(
                NormalizedJob(
                    source="weworkremotely_rss",
                    external_id=str(entry.get("id") or entry.get("guid") or url)[:200],
                    company=company,
                    title=title,
                    location=str(entry.get("location") or "Remote"),
                    remote=True,
                    description=clean_html(entry.get("summary") or entry.get("description")),
                    url=url,
                    apply_url=url,
                    tags=tags,
                    posted_at=parse_date(entry.get("published_parsed") or entry.get("published")),
                    raw={"feed": feed_url},
                )
            )
            if len(results) >= limit:
                return results
    return results
