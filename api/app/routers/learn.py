from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.learning import Mastery, Attempt

router = APIRouter()

@router.get("/progress/{profile_id}")
async def get_progress(profile_id: str, db: AsyncSession = Depends(get_db)):
    mastery_result = await db.execute(select(Mastery).where(Mastery.profile_id == profile_id))
    masteries = mastery_result.scalars().all()
    return {
        "profile_id": profile_id,
        "mastery": [{"concept_id": m.concept_id, "score": m.score, "is_mastered": m.is_mastered} for m in masteries]
    }

@router.get("/lessons/{lesson_id}")
async def get_lesson(lesson_id: str):
    import json, os
    path = "/content/dist/lessons.json"
    if not os.path.exists(path):
        raise HTTPException(404, "Content not compiled")
    with open(path) as f:
        lessons = json.load(f)
    lesson = next((l for l in lessons if l["id"] == lesson_id), None)
    if not lesson:
        raise HTTPException(404, "Lesson not found")
    return lesson

@router.get("/questions/{concept_id}")
async def get_questions(concept_id: str):
    import json, os
    path = "/content/dist/questions.json"
    if not os.path.exists(path):
        raise HTTPException(404, "Content not compiled")
    with open(path) as f:
        questions = json.load(f)
    return [q for q in questions if q.get("concept_id") == concept_id]
