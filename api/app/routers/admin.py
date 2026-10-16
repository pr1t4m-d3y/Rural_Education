from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User, UserRole
from app.models.community import Module, PartnerListing, ModerationReport

router = APIRouter()

async def require_admin(user: User = Depends(get_current_user)):
    if user.role != UserRole.platform_admin:
        raise HTTPException(403, "Admin only")
    return user

@router.get("/reviews/modules")
async def list_pending_modules(db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    mods = (await db.execute(select(Module).where(Module.status == "pending"))).scalars().all()
    return [{"id": m.id, "title": m.title, "owner_id": m.owner_id, "language": m.language} for m in mods]

@router.patch("/reviews/modules/{module_id}")
async def review_module(module_id: str, action: str, db: AsyncSession = Depends(get_db),
                         _=Depends(require_admin)):
    """action: approve | reject"""
    mod = (await db.execute(select(Module).where(Module.id == module_id))).scalar_one_or_none()
    if not mod:
        raise HTTPException(404, "Module not found")
    mod.status = "published" if action == "approve" else "rejected"
    return {"id": module_id, "status": mod.status}

@router.get("/reviews/listings")
async def list_pending_listings(db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    listings = (await db.execute(
        select(PartnerListing).where(PartnerListing.status == "pending")
    )).scalars().all()
    return [{"id": l.id, "title": l.title, "type": l.listing_type} for l in listings]

@router.patch("/reviews/listings/{listing_id}")
async def review_listing(listing_id: str, action: str, db: AsyncSession = Depends(get_db),
                          _=Depends(require_admin)):
    listing = (await db.execute(
        select(PartnerListing).where(PartnerListing.id == listing_id)
    )).scalar_one_or_none()
    if not listing:
        raise HTTPException(404)
    listing.status = "active" if action == "approve" else "rejected"
    return {"id": listing_id, "status": listing.status}

@router.get("/reports")
async def list_reports(db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    reports = (await db.execute(
        select(ModerationReport).where(ModerationReport.state == "open")
    )).scalars().all()
    return [{"id": r.id, "target_type": r.target_type, "target_id": r.target_id, "reason": r.reason}
            for r in reports]

@router.post("/verify/teacher/{user_id}")
async def verify_teacher(user_id: str, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    from datetime import datetime
    user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if not user:
        raise HTTPException(404)
    user.is_verified = True
    user.approved_at = datetime.utcnow()
    return {"user_id": user_id, "verified": True}
