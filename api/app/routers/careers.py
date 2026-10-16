from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User

router = APIRouter()

class CareerMatchRequest(BaseModel):
    profile: dict
    tryit_signals: list[dict] = []

@router.post("/match")
async def match_careers(req: CareerMatchRequest):
    """
    Server-side career matching — mirrors the offline engine.
    Returns top 5 diversified career recommendations with scores.
    """
    from app.services.engines import score_career, apply_diversity_reranking
    import json, os

    content_db_path = "/content/dist/careers.json"
    if not os.path.exists(content_db_path):
        return {"careers": [], "message": "Content not compiled yet"}

    with open(content_db_path) as f:
        all_careers = json.load(f)

    scored = [
        {"career": c, "score": score_career(c, req.profile, req.tryit_signals)}
        for c in all_careers
    ]
    top5 = apply_diversity_reranking(scored)
    return {"careers": top5}

@router.get("/")
async def list_careers():
    import json, os
    path = "/content/dist/careers.json"
    if not os.path.exists(path):
        return []
    with open(path) as f:
        return json.load(f)

@router.get("/{career_id}/pathway")
async def get_pathway(career_id: str):
    import json, os
    path = "/content/dist/pathways.json"
    if not os.path.exists(path):
        raise HTTPException(404, "Pathways not compiled")
    with open(path) as f:
        pathways = json.load(f)
    routes = [p for p in pathways if p.get("career_id") == career_id]
    if not routes:
        raise HTTPException(404, "Pathway not found")
    return routes
