from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from datetime import datetime
from typing import Optional

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User, UserRole
from app.models.community import PartnerListing, DoorCard

router = APIRouter()

class ListingRequest(BaseModel):
    title: str
    listing_type: str
    location_district: Optional[str] = None
    min_age: Optional[int] = None
    education_req: Optional[str] = None
    language: Optional[str] = None
    stipend_inr: Optional[float] = None
    deadline: Optional[str] = None
    apply_url: Optional[str] = None
    source_url: Optional[str] = None

@router.post("/listings")
async def create_listing(req: ListingRequest, db: AsyncSession = Depends(get_db),
                          user: User = Depends(get_current_user)):
    if user.role not in (UserRole.org_admin, UserRole.platform_admin):
        raise HTTPException(403, "Only verified partners can list")
    listing = PartnerListing(
        org_id=user.id, title=req.title, listing_type=req.listing_type,
        location_district=req.location_district, min_age=req.min_age,
        education_req=req.education_req, language=req.language,
        stipend_inr=req.stipend_inr,
        deadline=datetime.fromisoformat(req.deadline) if req.deadline else None,
        apply_url=req.apply_url, source_url=req.source_url,
    )
    db.add(listing)
    await db.flush()
    return {"id": listing.id, "status": listing.status}

@router.get("/listings")
async def get_listings(district: str | None = None, listing_type: str | None = None,
                        db: AsyncSession = Depends(get_db)):
    q = select(PartnerListing).where(PartnerListing.status == "active")
    if district:
        q = q.where(PartnerListing.location_district == district)
    if listing_type:
        q = q.where(PartnerListing.listing_type == listing_type)
    listings = (await db.execute(q)).scalars().all()
    return [{"id": l.id, "title": l.title, "type": l.listing_type, "stipend": l.stipend_inr,
             "deadline": l.deadline.isoformat() if l.deadline else None} for l in listings]
