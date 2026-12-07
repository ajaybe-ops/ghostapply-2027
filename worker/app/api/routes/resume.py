from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.ai.resume_parser import parse_resume
from app.api.deps import verify_signature

router = APIRouter(tags=["resume"], dependencies=[Depends(verify_signature)])


class ResumeParseRequest(BaseModel):
    text: str = Field(min_length=50, description="Plain text extracted by the Next.js route")
    filename: str | None = None


@router.post("/resume/parse")
async def resume_parse(payload: ResumeParseRequest) -> dict:
    parsed = await parse_resume(payload.text)
    return {"ok": True, "parsed": parsed}
