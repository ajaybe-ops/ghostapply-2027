"""Learning loop: turn outcomes into insights, then feed them back to the scorer.

Heuristics first (reliable, free); the LLM is optional and only writes prose.
"""

from __future__ import annotations

from collections import Counter
from typing import Any

from app.core.logging import get_logger
from app.db import repo

logger = get_logger("ghostapply.learning")

POSITIVE = {"interview", "offer"}


def _rate(positive: int, total: int) -> float:
    return round((positive / total) * 100, 1) if total else 0.0


def _insights_for(applications: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not applications:
        return []
    insights: list[dict[str, Any]] = []

    by_source: dict[str, list[dict[str, Any]]] = {}
    for application in applications:
        source = (application.get("jobs") or {}).get("source") or "unknown"
        by_source.setdefault(source, []).append(application)

    for source, items in sorted(by_source.items(), key=lambda kv: len(kv[1]), reverse=True):
        positive = sum(1 for a in items if a["status"] in POSITIVE)
        if len(items) >= 2:
            insights.append(
                {
                    "kind": "source",
                    "content": (
                        f"{source}: {positive}/{len(items)} applications reached interview "
                        f"({_rate(positive, len(items))}%)."
                    ),
                    "weight": min(1.0, len(items) / 20),
                }
            )

    interview_tags: Counter[str] = Counter()
    rejected_tags: Counter[str] = Counter()
    for application in applications:
        tags = (application.get("jobs") or {}).get("tags") or []
        bucket = interview_tags if application["status"] in POSITIVE else rejected_tags
        bucket.update(t.lower() for t in tags if t)

    for tag, count in interview_tags.most_common(3):
        if count >= 2:
            insights.append(
                {
                    "kind": "keyword",
                    "content": f"'{tag}' appears in {count} interview-stage applications — prioritise it.",
                    "weight": min(1.0, count / 10),
                }
            )

    if len(applications) >= 5:
        rate = _rate(sum(1 for a in applications if a["status"] in POSITIVE), len(applications))
        insights.append(
            {
                "kind": "summary",
                "content": (
                    f"Overall interview rate is {rate}% across {len(applications)} submitted "
                    "applications. Keep the daily cap steady and review letters that led to replies."
                ),
                "weight": 1.0,
            }
        )
    return insights


async def run_learning(user_id: str) -> dict[str, Any]:
    applications = repo.applications_for_learning(user_id)
    insights = _insights_for(applications)
    for insight in insights:
        repo.insert_insight(user_id, insight["kind"], insight["content"], insight["weight"])
    logger.info("learning user=%s apps=%d insights=%d", user_id, len(applications), len(insights))
    return {"applications": len(applications), "insights": len(insights)}
