"""Ingestion service: fetch every enabled source, dedupe, upsert.

Runs are intentionally sequential across sources (concurrency is per-source
inside the polite client) to keep memory and request bursts predictable on a
512 MB Render instance.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any

from app.core.config import settings
from app.core.logging import get_logger
from app.db import repo
from app.scrapers.base import NormalizedJob
from app.scrapers.registry import scrape_source

logger = get_logger("ghostapply.scrape")


async def _gather() -> tuple[list[NormalizedJob], dict[str, int], int]:
    collected: list[NormalizedJob] = []
    per_source: dict[str, int] = {}
    skipped = 0
    for name in settings.sources:
        try:
            jobs = await scrape_source(name)
            per_source[name] = len(jobs)
            collected.extend(jobs)
        except Exception as exc:  # one dead source must not kill the run
            logger.warning("source %s failed: %s", name, exc)
            per_source[name] = 0
            skipped += 1
    return collected, per_source, skipped


def _dedupe(jobs: list[NormalizedJob]) -> list[NormalizedJob]:
    seen: set[str] = set()
    unique: list[NormalizedJob] = []
    for job in jobs:
        row = job.to_row()
        key = row["dedupe_hash"]
        if key in seen:
            continue
        seen.add(key)
        unique.append(job)
    return unique


async def run_scrape() -> dict[str, Any]:
    started = datetime.now(timezone.utc)
    raw, per_source, source_failures = await _gather()
    unique = _dedupe(raw)
    rows = [job.to_row() for job in unique]

    hashes = [r["dedupe_hash"] for r in rows]
    existing = repo.existing_hashes(hashes)
    inserted = sum(1 for h in hashes if h not in existing)

    stored: list[dict[str, Any]] = []
    for i in range(0, len(rows), 100):
        stored.extend(repo.upsert_jobs(rows[i : i + 100]))

    logger.info(
        "scrape done: fetched=%d unique=%d inserted=%d updated=%d sources=%s",
        len(raw),
        len(unique),
        inserted,
        len(unique) - inserted,
        per_source,
    )
    return {
        "fetched": len(raw),
        "inserted": inserted,
        "updated": len(unique) - inserted,
        "skipped": source_failures,
        "sources": per_source,
        "duration_seconds": round((datetime.now(timezone.utc) - started).total_seconds(), 1),
    }
