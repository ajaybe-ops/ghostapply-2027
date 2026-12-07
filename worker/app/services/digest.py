"""Daily digest — one email per onboarded user."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from app.core.config import settings
from app.core.logging import get_logger
from app.db import repo
from app.services.email_sender import html_wrap, send_email

logger = get_logger("ghostapply.digest")


def _build_stats(user_id: str, since: datetime) -> dict[str, Any]:
    counters = repo.stats_since(user_id, since)
    new_matches = repo.matches_since(user_id, since)
    top = repo.top_matches(user_id, limit=3)
    return {
        "new_matches": new_matches,
        "auto_applied": counters["submitted"],
        "pending_approval": counters["pending_approval"],
        "interviews": counters["interviews"],
        "rejections": counters["rejections"],
        "top_jobs": [
            {
                "id": row["id"],
                "title": (row.get("jobs") or {}).get("title", ""),
                "company": (row.get("jobs") or {}).get("company", ""),
                "score": float(row.get("score") or 0),
            }
            for row in top
        ],
    }


def _render(stats: dict[str, Any]) -> tuple[str, str]:
    dashboard = f"{settings.app_url.rstrip('/')}/dashboard"
    jobs_url = f"{settings.app_url.rstrip('/')}/dashboard/matches"
    rows = "".join(
        f"<tr><td style='padding:8px 0'><strong>{job['title']}</strong><br/>"
        f"<span style='color:#64748b'>{job['company']}</span></td>"
        f"<td style='text-align:right;color:#4f46e5;font-weight:700'>{job['score']:.0f}%</td></tr>"
        for job in stats["top_jobs"]
    )
    body = f"""
<p style="margin:0 0 16px;font-size:15px">
<strong>{stats['new_matches']}</strong> new matches ·
<strong>{stats['auto_applied']}</strong> applied ·
<strong>{stats['pending_approval']}</strong> awaiting your review ·
<strong>{stats['interviews']}</strong> interviews
</p>
<table style="width:100%;border-collapse:collapse;font-size:14px">{rows}</table>
<p style="margin:24px 0 0">
<a href="{jobs_url}" style="background:#4f46e5;color:#fff;padding:10px 16px;
border-radius:8px;text-decoration:none;font-weight:600">Review matches</a>
&nbsp;&nbsp;<a href="{dashboard}" style="color:#4f46e5">Open dashboard</a>
</p>"""
    text = (
        f"{stats['new_matches']} new matches, {stats['auto_applied']} applied, "
        f"{stats['pending_approval']} awaiting review, {stats['interviews']} interviews. "
        f"Review: {jobs_url}"
    )
    return html_wrap("Today's job pipeline", body), text


async def send_digests(user_id: str | None = None) -> dict[str, Any]:
    since = datetime.now(timezone.utc) - timedelta(hours=24)
    sent = 0
    skipped = 0
    profiles = repo.list_profiles(onboarded_only=True)[:100]
    if user_id:
        profiles = [p for p in profiles if p["id"] == user_id]
    for profile in profiles:
        stats = _build_stats(profile["id"], since)
        html, text = _render(stats)
        delivered = await send_email(
            profile["email"],
            f"GhostApply · {stats['new_matches']} new matches, {stats['pending_approval']} to review",
            html,
            text,
        )
        if delivered:
            repo.insert_digest(profile["id"], stats)
            sent += 1
        else:
            skipped += 1
    logger.info("digest run: sent=%d skipped=%d", sent, skipped)
    return {"sent": sent, "skipped": skipped, "users": len(profiles)}
