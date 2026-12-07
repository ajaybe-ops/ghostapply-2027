from __future__ import annotations

import pytest

from app.ai.generator import (
    fallback_documents,
    is_safe,
    sanitize,
    word_count,
)

RESUME = {
    "parsed": {
        "name": "Ada Lovelace",
        "email": "ada@example.com",
        "skills": ["Python", "PostgreSQL", "FastAPI", "Docker"],
        "experience": [
            {
                "company": "Analytical Engines Ltd",
                "title": "Backend Engineer",
                "bullets": ["Built a billing API handling 1M requests per month"],
            }
        ],
    }
}

JOB = {
    "title": "Senior Python Engineer",
    "company": "Acme",
    "description": "We need Python, FastAPI, PostgreSQL and Docker experience.",
}


def test_fallback_uses_only_resume_facts() -> None:
    docs = fallback_documents(RESUME, JOB)
    letter = docs["cover_letter"]
    assert "Acme" in letter
    assert "Backend Engineer" in letter
    assert "Analytical Engines Ltd" in letter
    assert "Python" in letter
    # Never invent an employer that is not in the resume.
    assert "Google" not in letter


def test_fallback_has_no_placeholders() -> None:
    docs = fallback_documents(RESUME, JOB)
    assert "{{" not in docs["cover_letter"]
    assert "[" not in docs["cover_letter"]


def test_sanitize_strips_markdown_and_limits_words() -> None:
    text = "**Hello** _world_ " + "word " * 300
    cleaned = sanitize(text, max_words=50)
    assert "*" not in cleaned
    assert word_count(cleaned) <= 51


def test_is_safe_rejects_short_and_placeholders() -> None:
    assert not is_safe("Too short.")
    assert not is_safe("word " * 80 + " [COMPANY]")
    assert is_safe("I am applying for this role. " * 12)


@pytest.mark.parametrize("bad", ["{{name}}", "Lorem ipsum dolor sit amet", "INSERT COMPANY HERE"])
def test_placeholder_detection(bad: str) -> None:
    assert not is_safe(("filler " * 70) + bad)
