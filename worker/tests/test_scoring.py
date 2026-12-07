from __future__ import annotations

import pytest

from app.ai.scoring import combine_scores, cosine_similarity, semantic_to_percent


def test_cosine_identical_vectors() -> None:
    assert cosine_similarity([1.0, 2.0, 3.0], [1.0, 2.0, 3.0]) == pytest.approx(1.0)


def test_cosine_orthogonal_vectors() -> None:
    assert cosine_similarity([1.0, 0.0], [0.0, 1.0]) == pytest.approx(0.0)


def test_cosine_zero_vector_is_safe() -> None:
    assert cosine_similarity([0.0, 0.0], [1.0, 1.0]) == 0.0
    assert cosine_similarity([], []) == 0.0


def test_cosine_length_mismatch_is_zero() -> None:
    assert cosine_similarity([1.0, 2.0], [1.0]) == 0.0


def test_semantic_rescaling_band() -> None:
    assert semantic_to_percent(0.30) == 0.0
    assert semantic_to_percent(0.85) == 100.0
    assert 55 <= semantic_to_percent(0.65) <= 70


def test_combine_without_llm() -> None:
    assert combine_scores(0.65, None) == semantic_to_percent(0.65)


def test_combine_weights_llm_35_percent() -> None:
    semantic = semantic_to_percent(0.65)  # ~63.6
    score = combine_scores(0.65, 10.0)
    assert score == pytest.approx(round(semantic * 0.65 + 100 * 0.35, 1))


def test_combine_clamps_llm() -> None:
    assert combine_scores(0.65, 99) == combine_scores(0.65, 10)
    assert combine_scores(0.65, -5) == combine_scores(0.65, 0)
