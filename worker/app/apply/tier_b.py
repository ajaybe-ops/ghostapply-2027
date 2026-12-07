"""Tier B — email applications, with the cover letter as the body."""

from __future__ import annotations

import html
from typing import Any

from app.apply.tier_a import ApplyOutcome
from app.core.logging import get_logger
from app.services.email_sender import send_email

logger = get_logger("ghostapply.apply.email")


def _html_body(cover_letter: str) -> str:
    paragraphs = "".join(
        f"<p style='margin:0 0 12px'>{html.escape(p).replace(chr(10), '<br/>')}</p>"
        for p in cover_letter.split("\n\n")
        if p.strip()
    )
    return (
        "<div style='font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;"
        "font-size:14px;line-height:1.6;color:#0f172a;max-width:640px'>"
        f"{paragraphs}</div>"
    )


async def submit_via_email(
    *,
    job: dict[str, Any],
    profile: dict[str, Any],
    application: dict[str, Any],
    resume_pdf: bytes | None,
    packet_pdf: bytes | None,
    dry_run: bool,
) -> ApplyOutcome:
    recipient = job.get("apply_email")
    if not recipient:
        return ApplyOutcome(False, "manual", "No application email address found")
    subject = f"Application: {job.get('title', 'role')} — {profile.get('full_name') or profile.get('email')}"
    if dry_run:
        return ApplyOutcome(
            True, "dry_run", f"Dry run — would email {recipient} with the cover letter and resume"
        )

    attachments = []
    if resume_pdf:
        attachments.append({"filename": "resume.pdf", "content": resume_pdf})
    if packet_pdf:
        attachments.append({"filename": "cover-letter.pdf", "content": packet_pdf})

    delivered = await send_email(
        recipient,
        subject,
        _html_body(application.get("cover_letter") or ""),
        application.get("cover_letter") or "",
        attachments,
    )
    if delivered:
        return ApplyOutcome(True, "submitted", f"Email sent to {recipient}", external_ref=recipient)
    return ApplyOutcome(
        False,
        "failed",
        "Email delivery failed (check RESEND_API_KEY or SMTP credentials)",
    )
