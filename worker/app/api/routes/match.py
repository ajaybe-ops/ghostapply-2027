from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.deps import verify_signature
from app.services.matching import run_matching

router = APIRouter(tags=["match"], dependencies=[Depends(verify_signature)])


class MatchRequest(BaseModel):
    user_id: UUID
    limit: int | None = Field(default=None, ge=1, le=500)
    rescore: bool = False


@router.post("/match")
async def match(payload: MatchRequest) -> dict:
    return await run_matching(str(payload.user_id), limit=payload.limit, rescore=payload.rescore)
