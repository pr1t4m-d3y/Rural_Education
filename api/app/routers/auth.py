import hashlib
import random
from datetime import datetime, timedelta
from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.db import get_db
from app.core.security import create_access_token, get_current_user
from app.models.user import User

router = APIRouter()

# In production use Redis with TTL for OTP storage
_otp_store: dict[str, str] = {}

def _hash_phone(phone: str) -> str:
    return hashlib.sha256(phone.strip().encode()).hexdigest()

class OTPRequest(BaseModel):
    phone: str

class OTPVerify(BaseModel):
    phone: str
    otp: str
    role: str = "student"
    school_udise: str | None = None
    school_name: str | None = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    role: str

@router.post("/otp/send")
async def send_otp(req: OTPRequest):
    """Generate and send OTP. In prototype mode: echo it back (dev only)."""
    otp = str(random.randint(100000, 999999))
    phone_hash = _hash_phone(req.phone)
    _otp_store[phone_hash] = otp
    # TODO: integrate Twilio / MSG91 for production
    return {"message": "OTP sent", "dev_otp": otp}  # Remove dev_otp in production

@router.post("/otp/verify", response_model=TokenResponse)
async def verify_otp(req: OTPVerify, db: AsyncSession = Depends(get_db)):
    phone_hash = _hash_phone(req.phone)
    stored = _otp_store.get(phone_hash)
    if not stored or stored != req.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")

    del _otp_store[phone_hash]

    result = await db.execute(select(User).where(User.phone_hash == phone_hash))
    user = result.scalar_one_or_none()

    if not user:
        user = User(
            phone_hash=phone_hash,
            role=req.role,
            school_udise=req.school_udise,
            school_name=req.school_name,
            is_verified=True,
        )
        db.add(user)
        await db.flush()

    token = create_access_token({"sub": user.id, "role": user.role})
    return TokenResponse(access_token=token, user_id=user.id, role=user.role)

@router.get("/me")
async def me(current_user: User = Depends(get_current_user)):
    return {"id": current_user.id, "role": current_user.role, "verified": current_user.is_verified}
