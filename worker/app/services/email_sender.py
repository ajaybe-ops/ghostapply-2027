"""Email delivery: Resend free tier first, Gmail SMTP fallback."""

from __future__ import annotations

import asyncio
import base64
import smtplib
from email.message import EmailMessage
from typing import Any

from app.core.config import settings
from app.core.http import get_http
from app.core.logging import get_logger

logger = get_logger("ghostapply.email")


async def _send_resend(
    to: str,
    subject: str,
    html: str,
    text: str,
    attachments: list[dict[str, Any]],
) -> bool:
    if not settings.resend_api_key:
        return False
    payload: dict[str, Any] = {
        "from": settings.email_from,
        "to": [to],
        "subject": subject,
        "html": html,
        "text": text,
    }
    if settings.email_reply_to:
        payload["reply_to"] = settings.email_reply_to
    if attachments:
        payload["attachments"] = [
            {"filename": a["filename"], "content": base64.b64encode(a["content"]).decode()}
            for a in attachments
        ]
    response = await get_http().post(
        "https://api.resend.com/emails",
        headers={"Authorization": f"Bearer {settings.resend_api_key}"},
        json=payload,
    )
    if response.status_code >= 300:
        logger.warning("Resend failed (%s): %s", response.status_code, response.text[:200])
        return False
    return True


def _send_smtp_sync(to: str, subject: str, html: str, text: str,
                    attachments: list[dict[str, Any]]) -> bool:
    if not (settings.smtp_user and settings.smtp_pass):
        return False
    message = EmailMessage()
    message["From"] = settings.email_from
    message["To"] = to
    message["Subject"] = subject
    if settings.email_reply_to:
        message["Reply-To"] = settings.email_reply_to
    message.set_content(text)
    message.add_alternative(html, subtype="html")
    for attachment in attachments:
        message.add_attachment(
            attachment["content"],
            maintype="application",
            subtype="pdf",
            filename=attachment["filename"],
        )
    try:
        if settings.smtp_secure:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=30) as server:
                server.login(settings.smtp_user, settings.smtp_pass)
                server.send_message(message)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=30) as server:
                server.starttls()
                server.login(settings.smtp_user, settings.smtp_pass)
                server.send_message(message)
        return True
    except Exception as exc:
        logger.warning("SMTP failed: %s", exc)
        return False


async def send_email(
    to: str,
    subject: str,
    html: str,
    text: str = "",
    attachments: list[dict[str, Any]] | None = None,
) -> bool:
    """Try Resend, then SMTP. Returns False when nothing is configured."""
    attachments = attachments or []
    if await _send_resend(to, subject, html, text or subject, attachments):
        return True
    return await asyncio.to_thread(_send_smtp_sync, to, subject, html, text or subject, attachments)


def html_wrap(title: str, body: str) -> str:
    return f"""<!doctype html><html><body style="margin:0;padding:24px;background:#f8fafc;
font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0f172a">
<div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;
border-radius:12px;padding:28px">
<div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#6366f1;
font-weight:700;margin-bottom:6px">GhostApply 2027</div>
<h1 style="font-size:22px;margin:0 0 18px">{title}</h1>
{body}
<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
<p style="font-size:12px;color:#64748b;margin:0">
You are receiving this because you enabled the daily digest. Manage it in Settings.
</p></div></body></html>"""
