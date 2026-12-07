from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import verify_signature
from app.services.imap_sync import sync_inbox

router = APIRouter(tags=["imap"], dependencies=[Depends(verify_signature)])


class ImapRequest(BaseModel):
    user_id: UUID | None = None


@router.post("/imap/sync")
async def imap_sync(payload: ImapRequest) -> dict:
    return await sync_inbox(str(payload.user_id) if payload.user_id else None)
