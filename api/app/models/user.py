import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, Enum, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base
import enum

class UserRole(str, enum.Enum):
    student = "student"
    peer_tutor = "peer_tutor"
    teacher = "teacher"
    mentor = "mentor"
    org_admin = "org_admin"
    platform_admin = "platform_admin"

class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    phone_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    role: Mapped[str] = mapped_column(String(32), default=UserRole.student)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    # Teacher-specific
    school_udise: Mapped[str] = mapped_column(String(20), nullable=True)
    school_name: Mapped[str] = mapped_column(String(256), nullable=True)
    approved_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)
