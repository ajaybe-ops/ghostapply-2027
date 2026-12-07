from __future__ import annotations

from app.scrapers.base import make_dedupe_hash, normalize_key_part


def test_normalisation_ignores_case_and_punctuation() -> None:
    assert normalize_key_part("Acme, Inc.") == normalize_key_part("acme inc")


def test_hash_is_stable() -> None:
    first = make_dedupe_hash("Acme, Inc.", "Senior Engineer", "Remote")
    second = make_dedupe_hash("acme inc", "senior engineer", "remote")
    assert first == second
    assert len(first) == 16


def test_different_locations_differ() -> None:
    assert make_dedupe_hash("Acme", "Engineer", "Remote") != make_dedupe_hash(
        "Acme", "Engineer", "Berlin"
    )


def test_matches_javascript_implementation() -> None:
    # Keep this in sync with packages/shared/src/utils.ts (FNV-1a 64).
    assert make_dedupe_hash("Acme, Inc.", "Senior Engineer", "Remote") == "e30f547bfde10804"
