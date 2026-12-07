"""Optional local embeddings. Imported lazily so the base install stays small."""

from __future__ import annotations

import asyncio

from app.core.config import settings

_model = None
_lock = asyncio.Lock()


def _load_model():
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer  # type: ignore[import-not-found]

        _model = SentenceTransformer(settings.sentence_transformers_model)
    return _model


def _encode_sync(texts: list[str]) -> list[list[float]]:
    model = _load_model()
    vectors = model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
    return [list(map(float, vector)) for vector in vectors]


async def embed_local(texts: list[str]) -> list[list[float]]:
    async with _lock:
        return await asyncio.to_thread(_encode_sync, texts)
