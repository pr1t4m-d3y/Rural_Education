import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import String, DateTime, JSON, Boolean, Integer, Float, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base

class Attempt(Base):
    __tablename__ = "attempts"

    op_id: Mapped[str] = mapped_column(String, primary_key=True)  # ULID from client
    profile_id: Mapped[str] = mapped_column(String, index=True)
    question_id: Mapped[str] = mapped_column(String, index=True)
    option_id: Mapped[str] = mapped_column(String)
    is_correct: Mapped[bool] = mapped_column(Boolean)
    time_taken_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    hint_used: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    content_version: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)

class Mastery(Base):
    __tablename__ = "mastery"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    profile_id: Mapped[str] = mapped_column(String, index=True)
    concept_id: Mapped[str] = mapped_column(String, index=True)
    score: Mapped[float] = mapped_column(Float, default=0.0)  # 0-100
    consecutive_correct: Mapped[int] = mapped_column(Integer, default=0)
    is_mastered: Mapped[bool] = mapped_column(Boolean, default=False)
    last_updated: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class TryItSignal(Base):
    __tablename__ = "tryit_signals"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    op_id: Mapped[str] = mapped_column(String, unique=True)  # idempotency
    profile_id: Mapped[str] = mapped_column(String, index=True)
    activity_id: Mapped[str] = mapped_column(String)
    career_family: Mapped[str] = mapped_column(String(64))
    reaction: Mapped[str] = mapped_column(String(16))  # POSITIVE | NEUTRAL | NEGATIVE
    performance_band: Mapped[str] = mapped_column(String(16))  # HIGH | MEDIUM | LOW
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class ChecklistItem(Base):
    __tablename__ = "checklist_items"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    profile_id: Mapped[str] = mapped_column(String, index=True)
    opportunity_id: Mapped[str] = mapped_column(String, index=True)
    item_key: Mapped[str] = mapped_column(String(128))
    is_done: Mapped[bool] = mapped_column(Boolean, default=False)
    application_status: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    applied_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class OutboxOp(Base):
    __tablename__ = "outbox_ops"

    op_id: Mapped[str] = mapped_column(String, primary_key=True)
    device_id: Mapped[str] = mapped_column(String(64), index=True)
    profile_id: Mapped[str] = mapped_column(String, index=True)
    op_type: Mapped[str] = mapped_column(String(64))
    payload: Mapped[dict] = mapped_column(JSON)
    local_seq: Mapped[int] = mapped_column(Integer)
    acked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    acked_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
