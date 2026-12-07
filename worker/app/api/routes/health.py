from __future__ import annotations

from fastapi import APIRouter

from app.core.config import settings

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, object]:
    """Public liveness probe. Never touches the DB (Render cold-start ping)."""
    return {
        "ok": True,
        "service": "ghostapply-worker",
        "env": settings.app_env,
        "ai_configured": settings.ai_configured(),
        "sources": settings.sources,
    }
