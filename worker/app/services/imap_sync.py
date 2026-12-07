"""IMAP reply detection (Gmail app password or any IMAP server).

The mailbox is instance-level (one human's inbox), matching the self-hosted,
single-user deployment model. Multi-tenant operators should swap this for
per-user OAuth stored in `credentials`.
"""

from __future__ import annotations

import email
import imaplib
import re
from datetime import datetime, timezone
from email.header import decode_header
from email.policy import default
from typing import Any

from bs4 import BeautifulSoup

from app.core.config import settings
from app.core.logging import get_logger
from app.db import repo

logger = get_logger("ghostapply.imap")

REJECT = re.compile(
    r"(unfortunately|not moving forward|decided to pursue|other candidates|"
    r"regret to inform|not be proceeding|unable to offer)",
    re.I,
)
INTERVIEW = re.compile(
    r"(schedule (a|an) (call|interview|chat)|interview|next round|technical screen|"
    r"meet with|availability for a call)",
    re.I,
)
VIEWED = re.compile(r"(application (was )?received|thank you for applying|we received your)", re.I)

ORDER = {"viewed": 1, "interview": 2, "offer": 3, "rejected": 4}


def _decode(value: str | None) -> str:
    if not value:
        return ""
    parts = decode_header(value)
    output = []
    for chunk, charset in parts:
        if isinstance(chunk, bytes):
            output.append(chunk.decode(charset or "utf-8", errors="replace"))
        else:
            output.append(chunk)
    return "".join(output)


def _body(message: email.message.Message) -> str:
    if message.is_multipart():
        for part in message.walk():
            if part.get_content_type() == "text/plain":
                try:
                    return str(part.get_content())
                except Exception:
                    continue
        for part in message.walk():
            if part.get_content_type() == "text/html":
                try:
                    return BeautifulSoup(str(part.get_content()), "html.parser").get_text(" ")
                except Exception:
                    continue
        return ""
    try:
        return str(message.get_content())
    except Exception:
        return ""


def classify(subject: str, body: str) -> str | None:
    text = f"{subject}\n{body[:4000]}"
    if REJECT.search(text):
        return "rejected"
    if INTERVIEW.search(text):
        return "interview"
    if VIEWED.search(text):
        return "viewed"
    return None


def _find_application(
    applications: list[dict[str, Any]], sender: str, subject: str
) -> dict[str, Any] | None:
    haystack = f"{sender} {subject}".casefold()
    for application in applications:
        company = ((application.get("jobs") or {}).get("company") or "").casefold()
        if company and company in haystack:
            return application
    return None


async def sync_inbox(user_id: str | None = None) -> dict[str, Any]:
    if not (settings.imap_user and settings.imap_pass):
        return {"ok": False, "reason": "IMAP not configured", "processed": 0}

    profiles = repo.list_profiles(onboarded_only=True)
    if user_id:
        profiles = [p for p in profiles if p["id"] == user_id]
    if not profiles:
        return {"ok": False, "reason": "no onboarded profile", "processed": 0}
    profile = profiles[0]

    applications = repo.list_applications(profile["id"], limit=300)
    processed = 0
    updated = 0
    stored = 0

    client = imaplib.IMAP4_SSL(settings.imap_host, settings.imap_port)
    try:
        client.login(settings.imap_user, settings.imap_pass)
        client.select(settings.imap_mailbox)
        status, data = client.search(None, "UNSEEN")
        if status != "OK":
            return {"ok": False, "reason": "search failed", "processed": 0}
        ids = (data[0] or b"").split()[-50:]
        for message_id in ids:
            status, payload = client.fetch(message_id, "(RFC822)")
            if status != "OK" or not payload or not payload[0]:
                continue
            raw = payload[0][1]
            if not isinstance(raw, bytes):
                continue
            message = email.message_from_bytes(raw, policy=default)
            subject = _decode(message.get("Subject"))
            sender = _decode(message.get("From"))
            message_key = str(message.get("Message-ID") or "")[:255] or None
            body = _body(message)[:20_000]
            classification = classify(subject, body)
            processed += 1

            application = _find_application(applications, sender, subject)
            try:
                repo.insert_email(
                    {
                        "user_id": profile["id"],
                        "application_id": application["id"] if application else None,
                        "direction": "in",
                        "from_addr": sender[:320],
                        "to_addr": settings.imap_user,
                        "subject": subject[:500],
                        "body": body,
                        "message_id": message_key,
                        "classification": classification,
                        "received_at": datetime.now(timezone.utc).isoformat(),
                    }
                )
                stored += 1
            except Exception:
                pass  # duplicate Message-ID

            if application and classification:
                current = application["status"]
                if ORDER.get(classification, 0) > ORDER.get(current, 0) and current not in {
                    "offer", "interview"
                }:
                    repo.update_application(
                        application["id"],
                        {
                            "status": classification,
                            "applied_at": application.get("applied_at")
                            or datetime.now(timezone.utc).isoformat(),
                        },
                    )
                    repo.add_event(
                        profile["id"],
                        f"reply_{classification}",
                        application_id=application["id"],
                        job_id=application.get("job_id"),
                        payload={"subject": subject},
                    )
                    updated += 1
    finally:
        try:
            client.logout()
        except Exception:
            pass

    return {"ok": True, "processed": processed, "stored": stored, "updated": updated}
