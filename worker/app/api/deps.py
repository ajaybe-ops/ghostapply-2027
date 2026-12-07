"""FastAPI dependencies: request signing, plus a typed user id guard."""

from __future__ import annotations

from fastapi import Header, HTTPException, Request, status

from app.core.config import settings
from app.core.security import verify_request


async def verify_signature(
    request: Request,
    x_worker_timestamp: str | None = Header(default=None),
    x_worker_signature: str | None = Header(default=None),
) -> None:
    body = await request.body()
    if not verify_request(
        settings.worker_shared_secret,
        x_worker_timestamp,
        x_worker_signature,
        body,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired worker signature",
        )
