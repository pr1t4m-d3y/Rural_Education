import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import String, DateTime, JSON, Boolean, Integer, Float
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base

class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)  # null = local guest
    local_id: Mapped[str] = mapped_column(String(64), index=True)  # device-generated
    language: Mapped[str] = mapped_column(String(8), default="en")
    class_level: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # 9-12
    birth_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    state: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    district: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    avatar: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    nickname: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    consent_state: Mapped[str] = mapped_column(String(32), default="guest")  # guest | pending | consented
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class ProfileSignal(Base):
    __tablename__ = "profile_signals"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    profile_id: Mapped[str] = mapped_column(String, index=True)
    interests: Mapped[Optional[list]] = mapped_column(JSON, default=list)
    skills_claimed: Mapped[Optional[list]] = mapped_column(JSON, default=list)
    skills_observed: Mapped[Optional[list]] = mapped_column(JSON, default=list)
    goals: Mapped[Optional[list]] = mapped_column(JSON, default=list)
    constraints: Mapped[Optional[dict]] = mapped_column(JSON, default=dict)
    three_signals: Mapped[Optional[dict]] = mapped_column(JSON, default=dict)
    aspiration_text: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    confidence: Mapped[Optional[dict]] = mapped_column(JSON, default=dict)
    updated_by: Mapped[str] = mapped_column(String(32), default="guided")  # guided | free | edit
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Consent(Base):
    __tablename__ = "consents"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    student_id: Mapped[str] = mapped_column(String, index=True)
    guardian_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    scope: Mapped[list] = mapped_column(JSON, default=list)
    method: Mapped[str] = mapped_column(String(64))  # school_assisted | token | otp
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    withdrawn_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    evidence_ref: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    teacher_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
