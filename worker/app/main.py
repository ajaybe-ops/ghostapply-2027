"""FastAPI entrypoint. All functional routes require an HMAC signature."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    apply,
    autopilot,
    digest,
    generate,
    health,
    imap,
    learn,
    match,
    resume,
    scrape,
)
from app.core.config import settings
from app.core.http import close_http
from app.core.logging import configure_logging, get_logger

logger = get_logger("ghostapply.worker")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    problems = settings.missing_required()
    if problems:
        message = f"Missing required environment variables: {', '.join(problems)}"
        if settings.is_production:
            raise RuntimeError(message)
        logger.warning(message)
    if not settings.ai_configured():
        logger.warning("No AI provider configured — generation will use deterministic fallbacks")
    yield
    await close_http()


app = FastAPI(
    title="GhostApply 2027 Worker",
    version="0.1.0",
    description="Scraping, matching, generation and application dispatch.",
    lifespan=lifespan,
    docs_url="/docs" if not settings.is_production else None,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.app_url],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

app.include_router(health.router)
for router in (resume.router, scrape.router, match.router, generate.router,
               apply.router, digest.router, imap.router, learn.router, autopilot.router):
    app.include_router(router, prefix="/v1")
