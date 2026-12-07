"""Thin repository layer over PostgREST.

Every function is synchronous because supabase-py is synchronous; the volume is
low (a few hundred rows per cron run), so we accept the short event-loop block
instead of adding an async driver.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from app.db.client import get_supabase


def _table(name: str):
    return get_supabase().table(name)


def get_profile(user_id: str) -> dict[str, Any] | None:
    res = _table("profiles").select("*").eq("id", user_id).maybe_single().execute()
    return res.data if res else None


def list_profiles(onboarded_only: bool = True) -> list[dict[str, Any]]:
    query = _table("profiles").select("*")
    if onboarded_only:
        query = query.eq("onboarding_complete", True)
    return query.execute().data or []


def update_profile(user_id: str, payload: dict[str, Any]) -> None:
    _table("profiles").update(payload).eq("id", user_id).execute()


def get_primary_resume(user_id: str) -> dict[str, Any] | None:
    res = (
        _table("resumes")
        .select("*")
        .eq("user_id", user_id)
        .eq("is_primary", True)
        .order("created_at", desc=True)
        .limit(1)
        .maybe_single()
        .execute()
    )
    return res.data if res else None


def update_resume_embedding(resume_id: str, embedding: list[float]) -> None:
    _table("resumes").update({"embedding": embedding}).eq("id", resume_id).execute()


def list_recent_jobs(limit: int = 300) -> list[dict[str, Any]]:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    return (
        _table("jobs")
        .select("*")
        .gte("created_at", cutoff)
        .order("posted_at", desc=True, nullsfirst=False)
        .limit(limit)
        .execute()
        .data
        or []
    )


def get_job(job_id: str) -> dict[str, Any] | None:
    res = _table("jobs").select("*").eq("id", job_id).maybe_single().execute()
    return res.data if res else None


def existing_hashes(hashes: list[str]) -> set[str]:
    """Which dedupe hashes are already stored (used for insert/update counts)."""
    if not hashes:
        return set()
    found: set[str] = set()
    # PostgREST URL length is finite; chunk conservatively.
    for i in range(0, len(hashes), 100):
        chunk = hashes[i : i + 100]
        rows = _table("jobs").select("dedupe_hash").in_("dedupe_hash", chunk).execute().data or []
        found.update(r["dedupe_hash"] for r in rows)
    return found


def upsert_jobs(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not rows:
        return []
    # A batch must not contain the same conflict key twice.
    unique: dict[str, dict[str, Any]] = {r["dedupe_hash"]: r for r in rows}
    res = (
        _table("jobs")
        .upsert(list(unique.values()), on_conflict="dedupe_hash")
        .execute()
    )
    return res.data or []


def update_job(job_id: str, payload: dict[str, Any]) -> None:
    _table("jobs").update(payload).eq("id", job_id).execute()


def upsert_matches(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not rows:
        return []
    unique: dict[tuple[str, str], dict[str, Any]] = {
        (r["user_id"], r["job_id"]): r for r in rows
    }
    res = (
        _table("matches")
        .upsert(list(unique.values()), on_conflict="user_id,job_id")
        .execute()
    )
    return res.data or []


def get_match(match_id: str) -> dict[str, Any] | None:
    res = (
        _table("matches")
        .select("*, jobs(*), resumes(*)")
        .eq("id", match_id)
        .maybe_single()
        .execute()
    )
    return res.data if res else None


def get_application(application_id: str) -> dict[str, Any] | None:
    res = (
        _table("applications")
        .select("*, jobs(*), matches(*)")
        .eq("id", application_id)
        .maybe_single()
        .execute()
    )
    return res.data if res else None


def find_application(user_id: str, job_id: str) -> dict[str, Any] | None:
    res = (
        _table("applications")
        .select("*")
        .eq("user_id", user_id)
        .eq("job_id", job_id)
        .maybe_single()
        .execute()
    )
    return res.data if res else None


def create_application(payload: dict[str, Any]) -> dict[str, Any]:
    res = _table("applications").insert(payload).execute()
    return (res.data or [{}])[0]


def update_application(application_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    res = _table("applications").update(payload).eq("id", application_id).execute()
    return (res.data or [{}])[0]


def add_event(
    user_id: str,
    event_type: str,
    *,
    application_id: str | None = None,
    job_id: str | None = None,
    payload: dict[str, Any] | None = None,
) -> None:
    _table("events").insert(
        {
            "user_id": user_id,
            "application_id": application_id,
            "job_id": job_id,
            "type": event_type,
            "payload": payload or {},
        }
    ).execute()


def applications_today(user_id: str) -> int:
    res = get_supabase().rpc(
        "applications_today", {"p_user_id": user_id}
    ).execute()
    return int(res.data or 0)


def count_submitted_since(user_id: str, since: datetime) -> int:
    rows = (
        _table("applications")
        .select("id,status,applied_at")
        .eq("user_id", user_id)
        .gte("applied_at", since.isoformat())
        .execute()
        .data
        or []
    )
    return len(rows)


def list_applications(user_id: str, limit: int = 200) -> list[dict[str, Any]]:
    return (
        _table("applications")
        .select("*, jobs(*)")
        .eq("user_id", user_id)
        .order("updated_at", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )


def list_matches_for_user(user_id: str, limit: int = 100) -> list[dict[str, Any]]:
    return (
        _table("matches")
        .select("*, jobs(*)")
        .eq("user_id", user_id)
        .gte("score", 0)
        .order("score", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )


def existing_match_job_ids(user_id: str) -> set[str]:
    rows = (
        _table("matches").select("job_id").eq("user_id", user_id).execute().data or []
    )
    return {r["job_id"] for r in rows}


def stats_since(user_id: str, since: datetime) -> dict[str, Any]:
    rows = (
        _table("applications")
        .select("id,status,applied_at,created_at")
        .eq("user_id", user_id)
        .gte("created_at", since.isoformat())
        .execute()
        .data
        or []
    )
    return {
        "submitted": sum(1 for r in rows if r["status"] in {"submitted", "viewed", "interview", "offer", "rejected"}),
        "pending_approval": sum(1 for r in rows if r["status"] == "pending_approval"),
        "interviews": sum(1 for r in rows if r["status"] in {"interview", "offer"}),
        "rejections": sum(1 for r in rows if r["status"] == "rejected"),
    }


def matches_since(user_id: str, since: datetime) -> int:
    return (
        len(
            _table("matches")
            .select("id")
            .eq("user_id", user_id)
            .gte("created_at", since.isoformat())
            .execute()
            .data
            or []
        )
    )


def top_matches(user_id: str, limit: int = 3) -> list[dict[str, Any]]:
    return (
        _table("matches")
        .select("id,score,jobs(title,company)")
        .eq("user_id", user_id)
        .eq("status", "new")
        .order("score", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )


def insert_digest(user_id: str, stats: dict[str, Any]) -> None:
    _table("digests").insert({"user_id": user_id, "stats": stats}).execute()


def insert_insight(user_id: str, kind: str, content: str, weight: float = 1.0) -> None:
    _table("learning_insights").insert(
        {"user_id": user_id, "kind": kind, "content": content, "weight": weight}
    ).execute()


def recent_insights(user_id: str, limit: int = 20) -> list[dict[str, Any]]:
    return (
        _table("learning_insights")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )


def applications_for_learning(user_id: str) -> list[dict[str, Any]]:
    return (
        _table("applications")
        .select("*, jobs(title,company,tags,source,ats_type)")
        .eq("user_id", user_id)
        .in_("status", ["submitted", "viewed", "interview", "offer", "rejected"])
        .execute()
        .data
        or []
    )


def mark_match_status(match_id: str, status: str) -> None:
    _table("matches").update({"status": status}).eq("id", match_id).execute()


def insert_email(row: dict[str, Any]) -> None:
    _table("emails").insert(row).execute()


def emails_sent_today(user_id: str) -> int:
    start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    rows = (
        _table("emails")
        .select("id")
        .eq("user_id", user_id)
        .eq("direction", "out")
        .gte("created_at", start.isoformat())
        .execute()
        .data
        or []
    )
    return len(rows)
