"""One-call pipeline used by GitHub Actions.

Scrape → match every onboarded user → optionally sync IMAP, learn, digest.
Long-running by design (minutes), so it is called directly from the runner
rather than through a 60-second Vercel function.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.deps import verify_signature
from app.core.logging import get_logger
from app.db import repo
from app.services.digest import send_digests
from app.services.imap_sync import sync_inbox
from app.services.ingest import run_scrape
from app.services.learning import run_learning
from app.services.matching import run_matching

router = APIRouter(tags=["autopilot"], dependencies=[Depends(verify_signature)])
logger = get_logger("ghostapply.autopilot")


class AutopilotRequest(BaseModel):
    match: bool = True
    digest: bool = False
    imap: bool = False
    learning: bool = False
    limit: int | None = Field(default=None, ge=1, le=500)


@router.post("/autopilot")
async def autopilot(payload: AutopilotRequest) -> dict:
    result: dict = {"scrape": None, "users": 0, "digest": None, "imap": None, "learning": None}

    try:
        result["scrape"] = await run_scrape()
    except Exception as exc:
        logger.warning("scrape failed: %s", exc)
        result["scrape_error"] = str(exc)

    profiles = repo.list_profiles(onboarded_only=True)[:100]
    result["users"] = len(profiles)

    if payload.match:
        matched: dict[str, dict] = {}
        for profile in profiles:
            try:
                matched[profile["id"]] = await run_matching(profile["id"], limit=payload.limit)
            except Exception as exc:
                logger.warning("match failed for %s: %s", profile["id"], exc)
                matched[profile["id"]] = {"error": str(exc)}
        result["matches"] = matched

    if payload.imap:
        try:
            result["imap"] = await sync_inbox()
        except Exception as exc:
            logger.warning("imap sync failed: %s", exc)
            result["imap"] = {"error": str(exc)}

    if payload.learning:
        total = 0
        for profile in profiles:
            try:
                summary = await run_learning(profile["id"])
                total += int(summary.get("insights") or 0)
            except Exception as exc:
                logger.warning("learning failed for %s: %s", profile["id"], exc)
        result["learning"] = {"insights": total}

    if payload.digest:
        try:
            result["digest"] = await send_digests()
        except Exception as exc:
            logger.warning("digest failed: %s", exc)
            result["digest"] = {"error": str(exc)}

    return result
