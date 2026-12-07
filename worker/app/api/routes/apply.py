from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import verify_signature
from app.apply.dispatcher import apply_application

router = APIRouter(tags=["apply"], dependencies=[Depends(verify_signature)])


class ApplyRequest(BaseModel):
    application_id: UUID
    confirm: bool = False


@router.post("/apply")
async def apply(payload: ApplyRequest) -> dict:
    return await apply_application(str(payload.application_id), confirm=payload.confirm)
