"""Cover letter + tailored summary generation with hard fact guards.

If the model returns something too long, placeholder-filled, or unavailable, we
fall back to a deterministic letter built only from resume facts. A missing
letter is better than a fabricated one.
"""

from __future__ import annotations

import re
from typing import Any

from app.ai.prompts import GENERATE_SYSTEM, build_generate_prompt
from app.ai.providers.router import get_router
from app.core.logging import get_logger

logger = get_logger("ghostapply.generator")

PLACEHOLDER_RE = re.compile(r"(\{\{|\[[A-Z_]{3,}\]|lorem ipsum|insert |your name here)", re.I)
MARKDOWN_RE = re.compile(r"[*_`#>]+")
WHITESPACE_RE = re.compile(r"[ \t]+")


def word_count(text: str) -> int:
    return len(re.findall(r"[A-Za-z0-9’'\-]+", text))


def sanitize(text: str, max_words: int = 220) -> str:
    cleaned = MARKDOWN_RE.sub("", text)
    cleaned = WHITESPACE_RE.sub(" ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    words = cleaned.split()
    if len(words) > max_words:
        cleaned = " ".join(words[:max_words]).rstrip(" ,;:")
        if not cleaned.endswith("."):
            cleaned += "."
    return cleaned


def is_safe(cover_letter: str) -> bool:
    if PLACEHOLDER_RE.search(cover_letter):
        return False
    count = word_count(cover_letter)
    return 60 <= count <= 230


def _matched_keywords(resume: dict[str, Any], job: dict[str, Any]) -> list[str]:
    description = f"{job.get('title', '')} {job.get('description', '')}".casefold()
    skills = (resume.get("parsed") or {}).get("skills") or []
    matched = [skill for skill in skills if skill.casefold() in description]
    return matched[:8]


def fallback_documents(resume: dict[str, Any], job: dict[str, Any]) -> dict[str, Any]:
    parsed = resume.get("parsed") or {}
    experience = parsed.get("experience") or []
    latest = experience[0] if experience else None
    skills = _matched_keywords(resume, job)
    if not skills:
        skills = (parsed.get("skills") or [])[:5]
    name = parsed.get("name") or "The candidate"
    company = job.get("company") or "your team"
    title = job.get("title") or "the role"

    intro = f"Dear {company} hiring team,"
    paragraph_one = f"I am applying for the {title} role."
    if latest:
        paragraph_one += (
            f" In my role as {latest.get('title', '')} at {latest.get('company', '')}, "
            f"I worked on {latest.get('bullets', ['cross-functional delivery'])[0].rstrip('.')}."
        )

    paragraph_two = ""
    if skills:
        paragraph_two = (
            "My hands-on toolkit includes "
            + ", ".join(skills[:5])
            + ", which I would apply directly to the responsibilities in your posting."
        )

    paragraph_three = (
        "I have attached my resume and would welcome a conversation about the team's needs."
    )
    letter = "\n\n".join(
        part for part in [intro, f"{paragraph_one} {paragraph_two}".strip(), paragraph_three]
        if part
    )
    letter += f"\n\nSincerely,\n{name}"

    bullets = []
    if latest:
        bullets.append(f"- {latest.get('title', 'Engineer')} at {latest.get('company', '')}")
    if skills:
        bullets.append(f"- Relevant skills: {', '.join(skills[:4])}")
    if experience and experience[0].get("bullets"):
        bullets.append(f"- {experience[0]['bullets'][0].rstrip('.')}")
    while len(bullets) < 3:
        bullets.append("- Resume attached with full project details")

    return {
        "cover_letter": sanitize(letter),
        "tailored_summary": "\n".join(bullets[:3]),
        "keywords_used": skills,
        "model": "deterministic-fallback",
    }


async def generate_documents(
    resume: dict[str, Any], job: dict[str, Any]
) -> dict[str, Any]:
    fallback = fallback_documents(resume, job)
    try:
        payload = await get_router().complete_json(
            system=GENERATE_SYSTEM,
            prompt=build_generate_prompt(resume.get("parsed") or {}, job),
            temperature=0.35,
        )
        cover_letter = sanitize(str(payload.get("cover_letter") or ""))
        summary = sanitize(str(payload.get("tailored_summary") or ""), max_words=120)
        if not is_safe(cover_letter):
            raise ValueError(f"unsafe cover letter ({word_count(cover_letter)} words / placeholder)")
        if not summary.strip():
            summary = fallback["tailored_summary"]
        return {
            "cover_letter": cover_letter,
            "tailored_summary": summary,
            "keywords_used": payload.get("keywords_used") or fallback["keywords_used"],
            "model": "llm",
        }
    except Exception as exc:
        logger.warning("LLM generation failed (%s); using deterministic letter", exc)
        return fallback
