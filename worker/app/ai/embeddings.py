"""Embedding text builders + batched vectorisation."""

from __future__ import annotations

import hashlib
from typing import Any

from app.ai.providers.router import get_router
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger("ghostapply.embeddings")


def resume_embedding_text(resume: dict[str, Any]) -> str:
    parsed = resume.get("parsed") or {}
    parts = [
        parsed.get("summary") or "",
        "Skills: " + ", ".join(parsed.get("skills") or []),
        "Experience: "
        + "; ".join(
            f"{item.get('title', '')} at {item.get('company', '')}"
            for item in (parsed.get("experience") or [])
        ),
        (resume.get("raw_text") or "")[:6_000],
    ]
    return "\n".join(p for p in parts if p).strip()


def job_embedding_text(job: dict[str, Any]) -> str:
    return "\n".join(
        [
            str(job.get("title") or ""),
            str(job.get("company") or ""),
            "Tags: " + ", ".join(job.get("tags") or []),
            str(job.get("description") or "")[:6_000],
        ]
    ).strip()


def content_hash(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:32]


async def embed_many(texts: list[str]) -> list[list[float]]:
    """Embed in provider-sized batches, preserving order."""
    vectors: list[list[float]] = []
    batch_size = max(1, settings.embed_batch_size)
    router = get_router()
    for i in range(0, len(texts), batch_size):
        batch = texts[i : i + batch_size]
        batch_vectors = await router.embed(batch)
        for vector in batch_vectors:
            if len(vector) != settings.embedding_dimensions:
                raise ValueError(
                    f"Embedding dimension {len(vector)} != EMBEDDING_DIMENSIONS "
                    f"{settings.embedding_dimensions}. Check EMBEDDING_PROVIDER and the DB column."
                )
        vectors.extend(batch_vectors)
    return vectors


async def embed_one(text: str) -> list[float]:
    return (await embed_many([text]))[0]
