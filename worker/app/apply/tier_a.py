"""Tier A — direct HTTP submission to public ATS apply endpoints.

Important reality check (also in docs/SECURITY.md):
  • These endpoints are undocumented/undstable and may add CSRF or CAPTCHA at any
    time. Failures are normal and are downgraded, never retried aggressively.
  • We do not bypass CAPTCHA, login walls or CSRF protection.
  • `APPLY_DRY_RUN=true` (default) returns the exact payload without sending it.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.apply.ats import greenhouse_parts, lever_parts, workable_parts
from app.core.http import get_http
from app.core.logging import get_logger

logger = get_logger("ghostapply.apply.ats")


@dataclass(slots=True)
class ApplyOutcome:
    ok: bool
    status: str  # submitted | failed | manual | dry_run
    message: str
    external_ref: str | None = None
    screenshot_path: str | None = None


def _name_parts(profile: dict[str, Any], resume: dict[str, Any]) -> tuple[str, str]:
    parsed = resume.get("parsed") or {}
    full = (parsed.get("name") or profile.get("full_name") or "Applicant").strip()
    parts = full.split()
    return (parts[0], " ".join(parts[1:]) or "-")


def _candidate_fields(profile: dict[str, Any], resume: dict[str, Any]) -> dict[str, str]:
    parsed = resume.get("parsed") or {}
    first, last = _name_parts(profile, resume)
    return {
        "first_name": first,
        "last_name": last,
        "email": profile.get("email") or parsed.get("email") or "",
        "phone": parsed.get("phone") or "",
        "org": parsed.get("location") or profile.get("location") or "",
        "location": parsed.get("location") or profile.get("location") or "",
    }


def payload_preview(job: dict[str, Any], profile: dict[str, Any], resume: dict[str, Any]) -> dict[str, Any]:
    url = job.get("apply_url") or job.get("url") or ""
    fields = _candidate_fields(profile, resume)
    if greenhouse_parts(url):
        board, job_id = greenhouse_parts(url)  # type: ignore[misc]
        return {"endpoint": f"https://boards.greenhouse.io/{board}/jobs/{job_id}", "fields": fields}
    if lever_parts(url):
        org, posting = lever_parts(url)  # type: ignore[misc]
        return {"endpoint": f"https://jobs.lever.co/{org}/{posting}/apply", "fields": fields}
    if workable_parts(url):
        account, shortcode = workable_parts(url)  # type: ignore[misc]
        return {
            "endpoint": f"https://apply.workable.com/{account}/j/{shortcode}/apply/",
            "fields": fields,
        }
    return {"endpoint": url, "fields": fields}


async def submit_via_ats(
    *,
    job: dict[str, Any],
    profile: dict[str, Any],
    resume: dict[str, Any],
    resume_pdf: bytes | None,
    dry_run: bool,
) -> ApplyOutcome:
    url = job.get("apply_url") or job.get("url") or ""
    fields = _candidate_fields(profile, resume)

    if dry_run:
        preview = payload_preview(job, profile, resume)
        return ApplyOutcome(
            ok=True,
            status="dry_run",
            message=f"Dry run — would POST to {preview['endpoint']}",
            external_ref=None,
        )

    if not fields["email"]:
        return ApplyOutcome(False, "manual", "No email address available for the ATS form")

    files: dict[str, Any] = {}
    if resume_pdf:
        files["resume"] = ("resume.pdf", resume_pdf, "application/pdf")

    try:
        if greenhouse_parts(url):
            board, job_id = greenhouse_parts(url)  # type: ignore[misc]
            endpoint = f"https://boards.greenhouse.io/{board}/jobs/{job_id}"
            response = await get_http().post(
                endpoint,
                data={
                    "first_name": fields["first_name"],
                    "last_name": fields["last_name"],
                    "email": fields["email"],
                    "phone": fields["phone"],
                    "location": fields["location"],
                },
                files=files or None,
                headers={"Accept": "text/html,application/xhtml+xml"},
            )
        elif lever_parts(url):
            org, posting = lever_parts(url)  # type: ignore[misc]
            response = await get_http().post(
                f"https://jobs.lever.co/{org}/{posting}/apply",
                data={
                    "name": f"{fields['first_name']} {fields['last_name']}".strip(),
                    "email": fields["email"],
                    "phone": fields["phone"],
                    "org": fields["org"],
                },
                files=files or None,
            )
        elif workable_parts(url):
            account, shortcode = workable_parts(url)  # type: ignore[misc]
            response = await get_http().post(
                f"https://apply.workable.com/{account}/j/{shortcode}/apply/",
                data={
                    "firstname": fields["first_name"],
                    "lastname": fields["last_name"],
                    "email": fields["email"],
                    "phone": fields["phone"],
                },
                files=files or None,
            )
        else:
            return ApplyOutcome(False, "manual", "Unrecognised ATS — needs browser or manual apply")
    except Exception as exc:
        logger.warning("Tier A request failed: %s", exc)
        return ApplyOutcome(False, "failed", f"ATS request failed: {exc}")

    if response.status_code in (200, 201, 202, 204, 301, 302, 303):
        return ApplyOutcome(True, "submitted", f"ATS accepted the submission ({response.status_code})")
    if response.status_code in (401, 403):
        return ApplyOutcome(
            False,
            "manual",
            "ATS requires a browser session, CSRF token or CAPTCHA — approve via Tier C or apply manually",
        )
    return ApplyOutcome(False, "failed", f"ATS rejected the form ({response.status_code})")
