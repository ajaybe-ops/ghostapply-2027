from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import verify_signature
from app.db import repo
from app.services.learning import run_learning

router = APIRouter(tags=["learn"], dependencies=[Depends(verify_signature)])


class LearnRequest(BaseModel):
    user_id: UUID | None = None


@router.post("/learn")
async def learn(payload: LearnRequest) -> dict:
    if payload.user_id:
        return await run_learning(str(payload.user_id))
    results = []
    for profile in repo.list_profiles(onboarded_only=True)[:100]:
        results.append(await run_learning(profile["id"]))
    return {
        "users": len(results),
        "insights": sum(r["insights"] for r in results),
    }
