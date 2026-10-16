from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from datetime import datetime
from typing import Optional

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.community import Module, Enrolment, Doubt, Recommendation, ModerationReport

router = APIRouter()

class CreateModuleRequest(BaseModel):
    title: str
    concept_tags: list[str]
    language: str = "en"
    price_type: str = "free"
    price_inr: float = 0.0
    licence_attested: bool = False

class SubmitDoubtRequest(BaseModel):
    context_id: str
    student_id: str
    kind: str = "text"
    text_content: Optional[str] = None
    concept_id: Optional[str] = None

class ReportRequest(BaseModel):
    target_type: str
    target_id: str
    reason: Optional[str] = None

class EnrolRequest(BaseModel):
    student_id: str
    module_id: str

@router.get("/modules")
async def list_modules(concept_tag: str | None = None, language: str | None = None,
                       price_type: str | None = None, db: AsyncSession = Depends(get_db)):
    q = select(Module).where(Module.status == "published")
    if language:
        q = q.where(Module.language == language)
    if price_type:
        q = q.where(Module.price_type == price_type)
    modules = (await db.execute(q)).scalars().all()
    if concept_tag:
        modules = [m for m in modules if concept_tag in (m.concept_tags or [])]
    return [{"id": m.id, "title": m.title, "language": m.language, "price_type": m.price_type,
             "price_inr": m.price_inr, "size_mb": m.size_mb, "learner_count": m.learner_count,
             "avg_mastery_gain": m.avg_mastery_gain} for m in modules]

@router.post("/modules")
async def create_module(req: CreateModuleRequest, db: AsyncSession = Depends(get_db),
                        user: User = Depends(get_current_user)):
    mod = Module(
        owner_id=user.id, title=req.title, concept_tags=req.concept_tags,
        language=req.language, price_type=req.price_type, price_inr=req.price_inr,
        licence_attested=req.licence_attested,
    )
    db.add(mod)
    await db.flush()
    return {"id": mod.id, "status": mod.status}

@router.post("/modules/{module_id}/publish")
async def publish_module(module_id: str, db: AsyncSession = Depends(get_db),
                         user: User = Depends(get_current_user)):
    mod = (await db.execute(select(Module).where(Module.id == module_id))).scalar_one_or_none()
    if not mod:
        raise HTTPException(404, "Module not found")
    if mod.owner_id != user.id and user.role != "platform_admin":
        raise HTTPException(403, "Not your module")
    if not mod.licence_attested:
        raise HTTPException(400, "Licence attestation required")
    mod.status = "pending"
    mod.published_at = datetime.utcnow()
    return {"module_id": module_id, "status": "pending"}

@router.post("/enrolments")
async def enrol(req: EnrolRequest, db: AsyncSession = Depends(get_db)):
    existing = (await db.execute(
        select(Enrolment).where(Enrolment.student_id == req.student_id, Enrolment.module_id == req.module_id)
    )).scalar_one_or_none()
    if existing:
        return {"id": existing.id, "state": existing.state}
    mod = (await db.execute(select(Module).where(Module.id == req.module_id))).scalar_one_or_none()
    if not mod:
        raise HTTPException(404, "Module not found")
    source = "free" if mod.price_type == "free" else "paid"
    enrolment = Enrolment(student_id=req.student_id, module_id=req.module_id, source=source)
    db.add(enrolment)
    await db.flush()
    return {"id": enrolment.id, "state": enrolment.state}

@router.post("/doubts")
async def submit_doubt(req: SubmitDoubtRequest, db: AsyncSession = Depends(get_db)):
    doubt = Doubt(
        context_id=req.context_id, student_id=req.student_id,
        kind=req.kind, text_content=req.text_content, concept_id=req.concept_id,
    )
    db.add(doubt)
    await db.flush()
    return {"id": doubt.id, "status": "open"}

@router.post("/doubts/{doubt_id}/answer")
async def answer_doubt(doubt_id: str, answer_text: str, db: AsyncSession = Depends(get_db),
                       user: User = Depends(get_current_user)):
    doubt = (await db.execute(select(Doubt).where(Doubt.id == doubt_id))).scalar_one_or_none()
    if not doubt:
        raise HTTPException(404, "Doubt not found")
    doubt.answer_text = answer_text
    doubt.answered_by = user.id
    doubt.status = "answered"
    doubt.answered_at = datetime.utcnow()
    return {"id": doubt_id, "status": "answered"}

@router.post("/recommendations")
async def create_recommendation(
    student_id: str, opportunity_id: str | None = None, reason: str | None = None,
    db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    if user.role not in ("teacher", "platform_admin"):
        raise HTTPException(403, "Only teachers can recommend")
    rec = Recommendation(teacher_id=user.id, student_id=student_id,
                          opportunity_id=opportunity_id, reason=reason)
    db.add(rec)
    await db.flush()
    return {"id": rec.id, "state": "pending"}

@router.patch("/recommendations/{rec_id}")
async def respond_recommendation(rec_id: str, accept: bool, db: AsyncSession = Depends(get_db)):
    rec = (await db.execute(select(Recommendation).where(Recommendation.id == rec_id))).scalar_one_or_none()
    if not rec:
        raise HTTPException(404, "Recommendation not found")
    rec.state = "accepted" if accept else "declined"
    rec.responded_at = datetime.utcnow()
    return {"id": rec_id, "state": rec.state}

@router.post("/reports")
async def file_report(req: ReportRequest, db: AsyncSession = Depends(get_db),
                      user: User = Depends(get_current_user)):
    report = ModerationReport(reporter_id=user.id, target_type=req.target_type,
                               target_id=req.target_id, reason=req.reason)
    db.add(report)
    await db.flush()
    return {"id": report.id, "status": "open"}
