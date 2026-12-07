"""Approval-gated dispatch for all three tiers.

State machine:
  draft ──apply(confirm=false)──► pending_approval
  draft/pending_approval ──apply(confirm=true)──► submitted | failed | manual
  dry-run keeps the row at pending_approval and returns a preview.

Every transition writes an `events` row for the audit trail.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.apply.ats import host_is_tier_c
from app.apply.browser import submit_with_browser
from app.apply.tier_a import ApplyOutcome, submit_via_ats
from app.apply.tier_b import submit_via_email
from app.core.config import settings
from app.core.logging import get_logger
from app.db import repo, storage

logger = get_logger("ghostapply.apply")

TERMINAL = {"submitted", "viewed", "interview", "offer", "rejected", "withdrawn"}


def _download(path: str | None) -> bytes | None:
    if not path:
        return None
    try:
        return storage.download_bytes(path)
    except Exception as exc:
        logger.warning("download failed for %s: %s", path, exc)
        return None


def _daily_limit(profile: dict[str, Any]) -> int:
    prefs = profile.get("preferences") or {}
    requested = int(prefs.get("daily_limit") or settings.max_applications_per_day)
    return max(1, min(requested, settings.max_applications_per_day))


async def apply_application(application_id: str, *, confirm: bool) -> dict[str, Any]:
    application = repo.get_application(application_id)
    if application is None:
        raise ValueError("application not found")
    if application["status"] in TERMINAL:
        return {
            "application_id": application_id,
            "status": application["status"],
            "tier": application["tier"],
            "dry_run": False,
            "message": "Application was already submitted",
        }

    user_id = application["user_id"]
    profile = repo.get_profile(user_id)
    if profile is None:
        raise ValueError("profile not found")
    job = application.get("jobs") or {}
    if not job:
        raise ValueError("job missing from application")

    limit = _daily_limit(profile)
    if repo.applications_today(user_id) >= limit:
        repo.update_application(application_id, {"status": "manual", "error": "Daily cap reached"})
        return {
            "application_id": application_id,
            "status": "manual",
            "tier": application["tier"],
            "dry_run": False,
            "message": f"Daily application cap ({limit}) reached — try tomorrow",
        }

    if settings.human_approval_mode and not confirm:
        repo.update_application(application_id, {"status": "pending_approval"})
        repo.add_event(user_id, "approval_requested", application_id=application_id, job_id=job.get("id"))
        return {
            "application_id": application_id,
            "status": "pending_approval",
            "tier": application["tier"],
            "dry_run": settings.apply_dry_run,
            "message": "Waiting for your approval in the dashboard",
        }

    resume = repo.get_primary_resume(user_id)
    if resume is None:
        raise ValueError("no primary resume")

    packet = _download(application.get("resume_pdf_path"))
    original = _download(resume.get("storage_path"))

    tier = application.get("tier") or "manual"
    outcome: ApplyOutcome

    if tier == "A":
        outcome = await submit_via_ats(
            job=job,
            profile=profile,
            resume=resume,
            resume_pdf=original,
            dry_run=settings.apply_dry_run,
        )
        if not outcome.ok and settings.tier_c_enabled and host_is_tier_c(job.get("apply_url") or job.get("url") or ""):
            outcome = await submit_with_browser(
                job=job,
                profile=profile,
                resume=resume,
                application=application,
                resume_pdf=original,
                confirm=confirm,
            )
    elif tier == "B":
        if repo.emails_sent_today(user_id) >= settings.daily_email_cap:
            outcome = ApplyOutcome(
                False,
                "manual",
                "Daily email cap reached — application queued for tomorrow",
            )
        else:
            outcome = await submit_via_email(
                job=job,
                profile=profile,
                application=application,
                resume_pdf=original,
                packet_pdf=packet,
                dry_run=settings.apply_dry_run,
            )
    elif tier == "C":
        if not settings.tier_c_enabled:
            outcome = ApplyOutcome(False, "manual", "Tier C is disabled — apply manually")
        else:
            outcome = await submit_with_browser(
                job=job,
                profile=profile,
                resume=resume,
                application=application,
                resume_pdf=original,
                confirm=confirm,
            )
    else:
        outcome = ApplyOutcome(False, "manual", "No automated path — apply on the portal")

    now = datetime.now(timezone.utc).isoformat()
    payload: dict[str, Any] = {
        "attempts": int(application.get("attempts") or 0) + 1,
        "error": None if outcome.ok else outcome.message,
    }
    if outcome.status == "submitted":
        payload.update({"status": "submitted", "applied_at": now, "external_ref": outcome.external_ref})
    elif outcome.status == "dry_run":
        payload["status"] = "pending_approval"
    elif outcome.status == "manual":
        payload["status"] = "manual"
    else:
        payload["status"] = "failed"

    repo.update_application(application_id, payload)
    if outcome.status == "submitted" and tier == "B":
        try:
            repo.insert_email(
                {
                    "user_id": user_id,
                    "application_id": application_id,
                    "direction": "out",
                    "from_addr": settings.email_from,
                    "to_addr": job.get("apply_email"),
                    "subject": f"Application: {job.get('title', 'role')}",
                    "body": application.get("cover_letter") or "",
                    "classification": "application",
                }
            )
        except Exception as exc:
            logger.warning("failed to log outbound email: %s", exc)
    repo.add_event(
        user_id,
        f"apply_{outcome.status}",
        application_id=application_id,
        job_id=job.get("id"),
        payload={
            "tier": tier,
            "message": outcome.message,
            "screenshot": outcome.screenshot_path,
        },
    )
    if outcome.status == "submitted":
        repo.mark_match_status(application["match_id"], "generated") if application.get("match_id") else None

    return {
        "application_id": application_id,
        "status": payload["status"],
        "tier": tier,
        "dry_run": settings.apply_dry_run or outcome.status == "dry_run",
        "message": outcome.message,
    }
