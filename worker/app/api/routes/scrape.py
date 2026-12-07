from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import verify_signature
from app.services.ingest import run_scrape

router = APIRouter(tags=["scrape"], dependencies=[Depends(verify_signature)])


@router.post("/scrape")
async def scrape() -> dict:
    return await run_scrape()
