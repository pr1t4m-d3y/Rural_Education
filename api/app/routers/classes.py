import random
import string
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.community import Class, ClassMember
from app.models.learning import Mastery, Attempt

router = APIRouter()

def _gen_code(length=6) -> str:
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))

class CreateClassRequest(BaseModel):
    language: str = "en"
    school_ref: str | None = None

class JoinClassRequest(BaseModel):
    code: str
    student_id: str

@router.post("/")
async def create_class(req: CreateClassRequest, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role not in ("teacher", "platform_admin"):
        raise HTTPException(403, "Only teachers can create classes")
    code = _gen_code()
    # Ensure code is unique
    while (await db.execute(select(Class).where(Class.code == code))).scalar_one_or_none():
        code = _gen_code()
    cls = Class(teacher_id=user.id, code=code, language=req.language, school_ref=req.school_ref)
    db.add(cls)
    await db.flush()
    return {"id": cls.id, "code": code, "language": cls.language}

@router.post("/join")
async def join_class(req: JoinClassRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Class).where(Class.code == req.code, Class.status == "active"))
    cls = result.scalar_one_or_none()
    if not cls:
        raise HTTPException(404, "Class not found")
    existing = await db.execute(
        select(ClassMember).where(ClassMember.class_id == cls.id, ClassMember.student_id == req.student_id)
    )
    if not existing.scalar_one_or_none():
        db.add(ClassMember(class_id=cls.id, student_id=req.student_id))
    return {"class_id": cls.id, "teacher_id": cls.teacher_id, "language": cls.language}

@router.get("/{class_id}/heatmap")
async def get_heatmap(class_id: str, db: AsyncSession = Depends(get_db)):
    """Returns aggregated mastery data for all students in a class."""
    members = (await db.execute(
        select(ClassMember.student_id).where(ClassMember.class_id == class_id, ClassMember.status == "active")
    )).scalars().all()

    if not members:
        return {"class_id": class_id, "concepts": []}

    mastery_data = (await db.execute(
        select(Mastery.concept_id, func.avg(Mastery.score).label("avg_score"),
               func.count(Mastery.profile_id).label("student_count"))
        .where(Mastery.profile_id.in_(members))
        .group_by(Mastery.concept_id)
    )).all()

    return {
        "class_id": class_id,
        "student_count": len(members),
        "concepts": [
            {"concept_id": row.concept_id, "avg_score": round(row.avg_score, 1), "student_count": row.student_count}
            for row in mastery_data
        ]
    }

@router.get("/{class_id}/roster")
async def get_roster(class_id: str, db: AsyncSession = Depends(get_db)):
    members = (await db.execute(
        select(ClassMember).where(ClassMember.class_id == class_id)
    )).scalars().all()
    return [{"student_id": m.student_id, "status": m.status, "joined_at": m.joined_at.isoformat()} for m in members]
