"""Per-user document generation: LLM → PDF → storage → application row."""

from __future__ import annotations

from typing import Any

from app.ai.generator import generate_documents
from app.apply.ats import choose_tier
from app.core.logging import get_logger
from app.db import repo, storage
from app.services.pdf import render_packet_pdf

logger = get_logger("ghostapply.generate")

SENT = {"submitted", "viewed", "interview", "offer", "rejected", "withdrawn"}


async def generate_for_match(user_id: str, match_id: str) -> dict[str, Any]:
    match = repo.get_match(match_id)
    if match is None:
        raise ValueError("match not found")
    if match["user_id"] != user_id:
        raise PermissionError("match belongs to another user")

    profile = repo.get_profile(user_id)
    if profile is None:
        raise ValueError("profile not found")

    job = match.get("jobs") or {}
    resume = match.get("resumes") or {}
    if not job or not resume:
        raise ValueError("match is missing job or resume data")

    existing = repo.find_application(user_id, job["id"])
    if existing and existing["status"] in SENT:
        raise ValueError("an application was already submitted for this job")

    docs = await generate_documents(resume, job)
    tier = choose_tier(job)

    payload = {
        "user_id": user_id,
        "job_id": job["id"],
        "match_id": match["id"],
        "tier": tier,
        "status": "draft",
        "cover_letter": docs["cover_letter"],
        "tailored_summary": docs["tailored_summary"],
        "error": None,
    }
    if existing:
        application = repo.update_application(existing["id"], payload)
        application_id = existing["id"]
    else:
        application = repo.create_application(payload)
        application_id = application["id"]

    pdf = await render_packet_pdf(profile, resume, job, docs)
    pdf_path = None
    if pdf:
        pdf_path = f"{user_id}/generated/{application_id}.pdf"
        try:
            storage.upload_bytes(pdf_path, pdf, "application/pdf")
            repo.update_application(application_id, {"resume_pdf_path": pdf_path})
        except Exception as exc:
            logger.warning("PDF upload failed: %s", exc)
            pdf_path = None

    repo.mark_match_status(match["id"], "generated")
    repo.add_event(
        user_id,
        "documents_generated",
        application_id=application_id,
        job_id=job["id"],
        payload={"model": docs.get("model"), "tier": tier, "pdf": bool(pdf_path)},
    )

    return {
        "application_id": application_id,
        "cover_letter": docs["cover_letter"],
        "tailored_summary": docs["tailored_summary"],
        "pdf_path": pdf_path,
        "tier": tier,
    }
