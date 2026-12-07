"""Source registry. Add a module here to add a job board."""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from app.core.config import settings
from app.core.logging import get_logger
from app.scrapers import arbeitnow, himalayas, jobicy, remotive, remoteok, rss
from app.scrapers.base import NormalizedJob, PoliteClient

logger = get_logger("ghostapply.scrapers.registry")

ScraperFn = Callable[[PoliteClient, int], Awaitable[list[NormalizedJob]]]

SCRAPERS: dict[str, ScraperFn] = {
    "remotive": remotive.scrape,
    "remoteok": remoteok.scrape,
    "arbeitnow": arbeitnow.scrape,
    "himalayas": himalayas.scrape,
    "jobicy": jobicy.scrape,
    "weworkremotely_rss": rss.scrape,
}


async def scrape_source(name: str, limit: int | None = None) -> list[NormalizedJob]:
    scraper = SCRAPERS.get(name)
    if scraper is None:
        logger.warning("Unknown source %s — skipping", name)
        return []
    client = PoliteClient()
    return await scraper(client, limit or settings.max_jobs_per_source)
