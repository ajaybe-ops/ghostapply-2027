"""Matching pipeline: embeddings → cosine → optional LLM second pass."""

from __future__ import annotations

import json
from typing import Any

from app.ai.embeddings import embed_many, job_embedding_text, resume_embedding_text
from app.ai.prompts import SCORE_SYSTEM, build_score_prompt
from app.ai.providers.router import get_router
from app.ai.scoring import combine_scores, cosine_similarity, semantic_to_percent
from app.core.config import settings
from app.core.logging import get_logger
from app.db import repo

logger = get_logger("ghostapply.match")


def as_vector(value: Any) -> list[float] | None:
    if isinstance(value, list) and value:
        try:
            return [float(v) for v in value]
        except (TypeError, ValueError):
            return None
    if isinstance(value, str) and value:
        try:
            parsed = json.loads(value)
            if isinstance(parsed, list) and parsed:
                return [float(v) for v in parsed]
        except (json.JSONDecodeError, TypeError, ValueError):
            return None
    return None


def _candidate_snapshot(resume: dict[str, Any]) -> dict[str, Any]:
    parsed = resume.get("parsed") or {}
    return {
        "summary": parsed.get("summary"),
        "skills": (parsed.get("skills") or [])[:40],
        "experience": [
            {
                "title": item.get("title"),
                "company": item.get("company"),
                "bullets": (item.get("bullets") or [])[:4],
            }
            for item in (parsed.get("experience") or [])[:3]
        ],
    }


def _excluded(company: str, excluded: list[str]) -> bool:
    target = company.casefold()
    return any(name.casefold() in target for name in excluded if name)


async def run_matching(
    user_id: str, *, limit: int | None = None, rescore: bool = False
) -> dict[str, Any]:
    profile = repo.get_profile(user_id)
    if profile is None:
        raise ValueError("profile not found")
    resume = repo.get_primary_resume(user_id)
    if resume is None:
        raise ValueError("no primary resume — complete onboarding first")

    prefs = profile.get("preferences") or {}
    excluded = prefs.get("excluded_companies") or []
    remote_only = bool(prefs.get("remote_only", False))

    resume_vector = as_vector(resume.get("embedding"))
    if resume_vector is None:
        resume_vector = (await embed_many([resume_embedding_text(resume)]))[0]
        repo.update_resume_embedding(resume["id"], resume_vector)
        resume["embedding"] = resume_vector

    jobs = repo.list_recent_jobs(limit or settings.max_jobs_per_run)
    already = set() if rescore else repo.existing_match_job_ids(user_id)
    candidates = [
        job
        for job in jobs
        if job["id"] not in already
        and not _excluded(job.get("company") or "", excluded)
        and (job.get("remote") or not remote_only)
    ]

    needs_embedding = [j for j in candidates if as_vector(j.get("embedding")) is None]
    if needs_embedding:
        # Cap the work per run so a cold start cannot blow the free embedding quota.
        subset = needs_embedding[:150]
        texts = [job_embedding_text(j) for j in subset]
        vectors = await embed_many(texts)
        for job, vector in zip(subset, vectors, strict=True):
            repo.update_job(job["id"], {"embedding": vector})
            job["embedding"] = vector

    scored: list[tuple[dict[str, Any], float]] = []
    for job in candidates:
        job_vector = as_vector(job.get("embedding"))
        if job_vector is None:
            continue
        similarity = cosine_similarity(resume_vector, job_vector)
        scored.append((job, similarity))
    scored.sort(key=lambda pair: pair[1], reverse=True)

    # Feed previous interview/rejection patterns back into the second pass.
    snapshot = _candidate_snapshot(resume)
    insights = repo.recent_insights(user_id, limit=5)
    if insights:
        snapshot["learned_patterns"] = [row["content"] for row in insights]

    llm_budget = settings.llm_second_pass_limit if settings.llm_second_pass else 0
    rows: list[dict[str, Any]] = []
    above = 0
    for job, similarity in scored:
        llm_score: float | None = None
        rationale: str | None = None
        if llm_budget > 0 and similarity >= 0.42:
            llm_budget -= 1
            try:
                payload = await get_router().complete_json(
                    system=SCORE_SYSTEM,
                    prompt=build_score_prompt(snapshot, job),
                    temperature=0.0,
                )
                raw_score = float(payload.get("score", 0))
                llm_score = max(1.0, min(10.0, raw_score))
                rationale = str(payload.get("rationale") or "")[:500] or None
            except Exception as exc:
                logger.warning("LLM scoring failed for %s: %s", job["id"], exc)

        score = combine_scores(similarity, llm_score)
        if score >= settings.match_threshold:
            above += 1
        rows.append(
            {
                "user_id": user_id,
                "job_id": job["id"],
                "resume_id": resume["id"],
                "score": score,
                "semantic_score": semantic_to_percent(similarity),
                "llm_score": llm_score,
                "rationale": rationale,
                "status": "new",
            }
        )

    for i in range(0, len(rows), 100):
        repo.upsert_matches(rows[i : i + 100])

    logger.info("matched user=%s scored=%d above=%d", user_id, len(rows), above)
    return {"scored": len(rows), "above_threshold": above, "queued": above}
