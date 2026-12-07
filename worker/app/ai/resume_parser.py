"""Resume → structured facts.

Primary path: Gemini/Groq JSON parse. Fallback: conservative regex extraction
that never invents experience. If the LLM is unavailable the user can still
onboard, but the profile will be sparse — which is better than fabricated data.
"""

from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, Field

from app.ai.prompts import RESUME_PARSE_SYSTEM, build_resume_prompt
from app.ai.providers.router import get_router
from app.core.logging import get_logger

logger = get_logger("ghostapply.resume")

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}")
LINK_RE = re.compile(r"https?://[^\s)>,]+")

COMMON_SKILLS = {
    "python", "javascript", "typescript", "react", "next.js", "node.js", "sql",
    "postgresql", "mysql", "mongodb", "redis", "docker", "kubernetes", "aws",
    "gcp", "azure", "terraform", "linux", "git", "graphql", "rest", "fastapi",
    "django", "flask", "java", "spring", "kotlin", "swift", "go", "rust", "c++",
    "c#", ".net", "php", "ruby", "rails", "vue", "angular", "svelte", "tailwind",
    "html", "css", "figma", "pandas", "numpy", "pytorch", "tensorflow", "scikit-learn",
    "machine learning", "deep learning", "nlp", "llm", "langchain", "rag",
    "airflow", "spark", "kafka", "dbt", "snowflake", "bigquery", "tableau",
    "power bi", "excel", "ci/cd", "github actions", "jenkins", "playwright",
    "selenium", "pytest", "vitest", "jest", "cypress", "agile", "scrum",
    "product management", "data analysis", "data engineering", "devops",
}


class ExperienceModel(BaseModel):
    company: str = ""
    title: str = ""
    start: str | None = None
    end: str | None = None
    location: str | None = None
    bullets: list[str] = Field(default_factory=list)


class EducationModel(BaseModel):
    institution: str = ""
    degree: str | None = None
    field: str | None = None
    start: str | None = None
    end: str | None = None


class ProjectModel(BaseModel):
    name: str = ""
    description: str = ""
    url: str | None = None
    technologies: list[str] = Field(default_factory=list)


class ParsedResumeModel(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    links: list[str] = Field(default_factory=list)
    summary: str | None = None
    skills: list[str] = Field(default_factory=list)
    experience: list[ExperienceModel] = Field(default_factory=list)
    education: list[EducationModel] = Field(default_factory=list)
    projects: list[ProjectModel] = Field(default_factory=list)


def _dedupe(values: list[str], limit: int) -> list[str]:
    seen: set[str] = set()
    output: list[str] = []
    for value in values:
        key = value.strip()
        if not key or key.casefold() in seen:
            continue
        seen.add(key.casefold())
        output.append(key)
        if len(output) >= limit:
            break
    return output


def heuristic_parse(text: str) -> ParsedResumeModel:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    name = None
    if lines:
        first = lines[0]
        if "@" not in first and len(first) <= 80 and not re.search(r"\d{3}", first):
            name = first

    emails = EMAIL_RE.findall(text)
    phones = [p.strip() for p in PHONE_RE.findall(text) if len(re.sub(r"\D", "", p)) >= 7]
    links = _dedupe(LINK_RE.findall(text), 6)
    lowered = text.casefold()
    skills = sorted(skill for skill in COMMON_SKILLS if skill in lowered)
    # Keep only skills with a word-ish boundary for ambiguous short tokens.
    skills = [s for s in skills if len(s) > 2 or s in {"go", "c#", "c++", "r"}]

    return ParsedResumeModel(
        name=name,
        email=emails[0].lower() if emails else None,
        phone=phones[0] if phones else None,
        location=None,
        links=links,
        summary=None,
        skills=_dedupe(skills, 40),
        experience=[],
        education=[],
        projects=[],
    )


async def parse_resume(text: str) -> dict[str, Any]:
    """Return a ParsedResume dict. Never raises for LLM/parse failures."""
    try:
        payload = await get_router().complete_json(
            system=RESUME_PARSE_SYSTEM,
            prompt=build_resume_prompt(text),
            temperature=0.0,
        )
        parsed = ParsedResumeModel.model_validate(payload)
        result = parsed.model_dump()
        # An LLM sometimes returns empty skills; the regex pass is a safe union.
        fallback = heuristic_parse(text)
        if not result["skills"]:
            result["skills"] = fallback.skills
        if not result["email"]:
            result["email"] = fallback.email
        if not result["links"]:
            result["links"] = fallback.links
        if not result["name"]:
            result["name"] = fallback.name
        return result
    except Exception as exc:
        logger.warning("LLM resume parse unavailable (%s); using heuristic extraction", exc)
        return heuristic_parse(text).model_dump()
