import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import String, DateTime, JSON, Boolean, Integer, Float, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base

class Class(Base):
    __tablename__ = "classes"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    teacher_id: Mapped[str] = mapped_column(String, index=True)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True)
    school_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    language: Mapped[str] = mapped_column(String(8), default="en")
    status: Mapped[str] = mapped_column(String(32), default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class ClassMember(Base):
    __tablename__ = "class_members"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    class_id: Mapped[str] = mapped_column(String, index=True)
    student_id: Mapped[str] = mapped_column(String, index=True)
    status: Mapped[str] = mapped_column(String(32), default="active")
    joined_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class Module(Base):
    __tablename__ = "modules"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id: Mapped[str] = mapped_column(String, index=True)
    title: Mapped[str] = mapped_column(String(256))
    concept_tags: Mapped[list] = mapped_column(JSON, default=list)
    language: Mapped[str] = mapped_column(String(8), default="en")
    price_type: Mapped[str] = mapped_column(String(32), default="free")  # free | paid | sponsor | subscription
    price_inr: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(32), default="draft")  # draft | school | pending | published
    size_mb: Mapped[float] = mapped_column(Float, default=0.0)
    licence_attested: Mapped[bool] = mapped_column(Boolean, default=False)
    learner_count: Mapped[int] = mapped_column(Integer, default=0)
    avg_mastery_gain: Mapped[float] = mapped_column(Float, default=0.0)
    ai_draft_flag: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    published_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

class ModuleLesson(Base):
    __tablename__ = "module_lessons"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    module_id: Mapped[str] = mapped_column(String, index=True)
    order: Mapped[int] = mapped_column(Integer)
    audio_ref: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    text_content: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)

class Enrolment(Base):
    __tablename__ = "enrolments"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    student_id: Mapped[str] = mapped_column(String, index=True)
    module_id: Mapped[str] = mapped_column(String, index=True)
    source: Mapped[str] = mapped_column(String(32), default="free")  # free | paid | sponsor
    state: Mapped[str] = mapped_column(String(32), default="active")
    progress_pct: Mapped[float] = mapped_column(Float, default=0.0)
    enrolled_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class Doubt(Base):
    __tablename__ = "doubts"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    context_id: Mapped[str] = mapped_column(String, index=True)  # class_id or module_id
    student_id: Mapped[str] = mapped_column(String, index=True)
    kind: Mapped[str] = mapped_column(String(16))  # voice | text
    transcript_ref: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    text_content: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    concept_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="open")  # open | answered | escalated
    answered_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    answer_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    answered_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

class Recommendation(Base):
    __tablename__ = "recommendations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    teacher_id: Mapped[str] = mapped_column(String, index=True)
    student_id: Mapped[str] = mapped_column(String, index=True)
    opportunity_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    talent_flags: Mapped[list] = mapped_column(JSON, default=list)
    state: Mapped[str] = mapped_column(String(32), default="pending")  # pending | accepted | declined
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    responded_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

class DoorCard(Base):
    __tablename__ = "door_cards"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    student_id: Mapped[str] = mapped_column(String, unique=True, index=True)
    shared_skills: Mapped[list] = mapped_column(JSON, default=list)
    endorsements: Mapped[list] = mapped_column(JSON, default=list)
    share_tokens: Mapped[list] = mapped_column(JSON, default=list)
    goal_text: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    idempotency_key: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    payer_ref: Mapped[str] = mapped_column(String(128))
    module_id: Mapped[str] = mapped_column(String)
    student_id: Mapped[str] = mapped_column(String)
    amount_inr: Mapped[float] = mapped_column(Float)
    state: Mapped[str] = mapped_column(String(32), default="pending")  # pending | succeeded | failed | refunded
    guardian_approved: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class PartnerListing(Base):
    __tablename__ = "partner_listings"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    org_id: Mapped[str] = mapped_column(String, index=True)
    title: Mapped[str] = mapped_column(String(256))
    listing_type: Mapped[str] = mapped_column(String(64))  # apprenticeship | internship | scholarship | mentoring
    location_district: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    min_age: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    education_req: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    language: Mapped[Optional[str]] = mapped_column(String(8), nullable=True)
    stipend_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    deadline: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    apply_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="pending")  # pending | active | expired
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    actor_id: Mapped[str] = mapped_column(String, index=True)
    action: Mapped[str] = mapped_column(String(128))
    target_type: Mapped[str] = mapped_column(String(64))
    target_id: Mapped[str] = mapped_column(String)
    metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class ModerationReport(Base):
    __tablename__ = "moderation_reports"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    reporter_id: Mapped[str] = mapped_column(String)
    target_type: Mapped[str] = mapped_column(String(64))  # module | doubt | listing
    target_id: Mapped[str] = mapped_column(String)
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    state: Mapped[str] = mapped_column(String(32), default="open")  # open | resolved | dismissed
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
