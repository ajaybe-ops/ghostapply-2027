"""Pure scoring maths — no I/O, fully unit-tested."""

from __future__ import annotations

import math


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """Cosine similarity clamped to [-1, 1]; 0 for empty/zero vectors."""
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for x, y in zip(a, b, strict=True):
        dot += x * y
        norm_a += x * x
        norm_b += y * y
    if norm_a <= 0 or norm_b <= 0:
        return 0.0
    value = dot / (math.sqrt(norm_a) * math.sqrt(norm_b))
    return max(-1.0, min(1.0, value))


def semantic_to_percent(similarity: float) -> float:
    """Map cosine similarity to a 0–100 human-readable score.

    Embedding similarities for relevant resume/JD pairs usually land in
    0.45–0.85. Rescaling that band keeps the dashboard honest: 0.45 → ~18,
    0.65 → ~62, 0.85 → ~100. Negative values clamp to 0.
    """
    scaled = (max(0.0, similarity) - 0.30) / 0.55 * 100
    return round(max(0.0, min(100.0, scaled)), 1)


def combine_scores(semantic_similarity: float, llm_score: float | None) -> float:
    """0.65 semantic + 0.35 LLM (LLM is 1–10 → ×10). Returns 0–100."""
    semantic = semantic_to_percent(semantic_similarity)
    if llm_score is None:
        return round(semantic, 1)
    llm = max(0.0, min(10.0, float(llm_score))) * 10.0
    return round(semantic * 0.65 + llm * 0.35, 1)


def is_above_threshold(score: float, threshold: float) -> bool:
    return score >= threshold
