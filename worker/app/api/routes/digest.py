from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import verify_signature
from app.services.digest import send_digests

router = APIRouter(tags=["digest"], dependencies=[Depends(verify_signature)])


class DigestRequest(BaseModel):
    user_id: UUID | None = None


@router.post("/digest")
async def digest(payload: DigestRequest) -> dict:
    return await send_digests(str(payload.user_id) if payload.user_id else None)
