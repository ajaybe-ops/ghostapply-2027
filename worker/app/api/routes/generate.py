from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import verify_signature
from app.services.generation import generate_for_match

router = APIRouter(tags=["generate"], dependencies=[Depends(verify_signature)])


class GenerateRequest(BaseModel):
    user_id: UUID
    match_id: UUID


@router.post("/generate")
async def generate(payload: GenerateRequest) -> dict:
    return await generate_for_match(str(payload.user_id), str(payload.match_id))
