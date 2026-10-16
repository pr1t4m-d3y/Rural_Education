import secrets
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from datetime import datetime, timedelta
from typing import Optional

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.community import DoorCard

router = APIRouter()

class DoorCardUpdateRequest(BaseModel):
    shared_skills: list[dict]
    goal_text: Optional[str] = None
    endorsements: list[dict] = []

@router.get("/me")
async def get_my_card(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    card = (await db.execute(select(DoorCard).where(DoorCard.student_id == user.id))).scalar_one_or_none()
    if not card:
        raise HTTPException(404, "Door Card not created yet")
    return card

@router.put("/me")
async def update_card(req: DoorCardUpdateRequest, db: AsyncSession = Depends(get_db),
                       user: User = Depends(get_current_user)):
    card = (await db.execute(select(DoorCard).where(DoorCard.student_id == user.id))).scalar_one_or_none()
    if not card:
        card = DoorCard(student_id=user.id)
        db.add(card)
    card.shared_skills = req.shared_skills
    card.endorsements = req.endorsements
    card.goal_text = req.goal_text
    await db.flush()
    return {"updated": True}

@router.post("/shares")
async def create_share_token(expires_hours: int = 72, db: AsyncSession = Depends(get_db),
                              user: User = Depends(get_current_user)):
    """Generate an expiring share token for the student's Door Card."""
    card = (await db.execute(select(DoorCard).where(DoorCard.student_id == user.id))).scalar_one_or_none()
    if not card:
        raise HTTPException(404, "Create your Door Card first")
    token = secrets.token_urlsafe(24)
    expiry = (datetime.utcnow() + timedelta(hours=expires_hours)).isoformat()
    tokens = list(card.share_tokens or [])
    tokens.append({"token": token, "expires_at": expiry, "created_at": datetime.utcnow().isoformat()})
    card.share_tokens = tokens
    return {"token": token, "expires_at": expiry, "view_url": f"/v1/doorcard/{token}"}

@router.get("/{token}")
async def view_door_card(token: str, db: AsyncSession = Depends(get_db)):
    """Public endpoint to view a shared Door Card via token."""
    all_cards = (await db.execute(select(DoorCard))).scalars().all()
    for card in all_cards:
        tokens = card.share_tokens or []
        matched = next((t for t in tokens if t.get("token") == token), None)
        if matched:
            if datetime.utcnow() > datetime.fromisoformat(matched["expires_at"]):
                raise HTTPException(410, "Share link has expired")
            return {
                "skills": card.shared_skills,
                "endorsements": card.endorsements,
                "goal": card.goal_text,
                "shared_at": matched["created_at"],
            }
    raise HTTPException(404, "Invalid or expired share link")
