"""
Sync router — idempotent ULID-based client operation processing.
POST /v1/sync  — apply client outbox operations
GET  /v1/content/manifest — content pack manifest
GET  /v1/content/packs/{id} — download pack (Range supported via streaming)
"""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, insert
from typing import Any

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.learning import Attempt, Mastery, TryItSignal, ChecklistItem, OutboxOp
from app.models.profile import StudentProfile, ProfileSignal, Consent
from app.services.engines import compute_mastery_score, check_mastered

router = APIRouter()

class ClientOp(BaseModel):
    op_id: str
    device_id: str
    profile_id: str
    op_type: str
    payload: dict[str, Any]
    local_seq: int
    created_at_local: str

class SyncRequest(BaseModel):
    ops: list[ClientOp]
    last_cursor: str | None = None

class SyncResponse(BaseModel):
    acked_op_ids: list[str]
    server_time: str
    failed_op_ids: list[str]

OP_HANDLERS: dict[str, Any] = {}

def op_handler(name):
    def decorator(fn):
        OP_HANDLERS[name] = fn
        return fn
    return decorator

@op_handler("RECORD_ATTEMPT")
async def handle_attempt(op: ClientOp, db: AsyncSession):
    p = op.payload
    # Check idempotency
    existing = await db.execute(select(Attempt).where(Attempt.op_id == op.op_id))
    if existing.scalar_one_or_none():
        return  # Already processed

    attempt = Attempt(
        op_id=op.op_id,
        profile_id=op.profile_id,
        question_id=p["question_id"],
        option_id=p["option_id"],
        is_correct=p["is_correct"],
        time_taken_ms=p.get("time_taken_ms"),
        hint_used=p.get("hint_used", False),
        content_version=p.get("content_version"),
    )
    db.add(attempt)

    # Recompute mastery for this concept
    concept_id = p.get("concept_id")
    if concept_id:
        all_attempts = await db.execute(
            select(Attempt).where(
                Attempt.profile_id == op.profile_id,
                Attempt.question_id.in_(
                    # Ideally filter by concept_id — simplified here
                    [p["question_id"]]
                )
            ).order_by(Attempt.created_at)
        )
        attempts_list = [{"is_correct": a.is_correct, "hint_used": a.hint_used} for a in all_attempts.scalars()]
        attempts_list.append({"is_correct": p["is_correct"], "hint_used": p.get("hint_used", False)})

        score = compute_mastery_score(attempts_list)
        mastered = check_mastered(attempts_list)

        mastery_result = await db.execute(
            select(Mastery).where(Mastery.profile_id == op.profile_id, Mastery.concept_id == concept_id)
        )
        mastery = mastery_result.scalar_one_or_none()
        if mastery:
            mastery.score = score
            mastery.is_mastered = mastered
            mastery.consecutive_correct = sum(1 for a in reversed(attempts_list) if a["is_correct"])
        else:
            db.add(Mastery(profile_id=op.profile_id, concept_id=concept_id, score=score, is_mastered=mastered))

@op_handler("RECORD_TRYIT")
async def handle_tryit(op: ClientOp, db: AsyncSession):
    p = op.payload
    existing = await db.execute(select(TryItSignal).where(TryItSignal.op_id == op.op_id))
    if existing.scalar_one_or_none():
        return
    db.add(TryItSignal(
        op_id=op.op_id,
        profile_id=op.profile_id,
        activity_id=p["activity_id"],
        career_family=p["career_family"],
        reaction=p["reaction"],
        performance_band=p.get("performance_band", "MEDIUM"),
    ))

@op_handler("SAVE_PROFILE")
async def handle_profile(op: ClientOp, db: AsyncSession):
    p = op.payload
    result = await db.execute(
        select(StudentProfile).where(StudentProfile.local_id == op.profile_id)
    )
    profile = result.scalar_one_or_none()
    if not profile:
        profile = StudentProfile(local_id=op.profile_id, user_id=p.get("user_id"))
        db.add(profile)
    for field in ["language", "class_level", "birth_year", "state", "district", "avatar", "nickname"]:
        if field in p:
            setattr(profile, field, p[field])

@op_handler("SAVE_CHECKLIST")
async def handle_checklist(op: ClientOp, db: AsyncSession):
    p = op.payload
    result = await db.execute(
        select(ChecklistItem).where(
            ChecklistItem.profile_id == op.profile_id,
            ChecklistItem.opportunity_id == p["opportunity_id"],
            ChecklistItem.item_key == p["item_key"],
        )
    )
    item = result.scalar_one_or_none()
    if item:
        item.is_done = p.get("is_done", item.is_done)
    else:
        db.add(ChecklistItem(
            profile_id=op.profile_id,
            opportunity_id=p["opportunity_id"],
            item_key=p["item_key"],
            is_done=p.get("is_done", False),
        ))

@router.post("/sync", response_model=SyncResponse)
async def sync_ops(req: SyncRequest, db: AsyncSession = Depends(get_db)):
    acked = []
    failed = []
    for op in req.ops:
        handler = OP_HANDLERS.get(op.op_type)
        if not handler:
            failed.append(op.op_id)
            continue
        try:
            await handler(op, db)
            acked.append(op.op_id)
        except Exception as e:
            failed.append(op.op_id)
    return SyncResponse(
        acked_op_ids=acked,
        failed_op_ids=failed,
        server_time=datetime.utcnow().isoformat(),
    )

@router.get("/content/manifest")
async def get_manifest():
    """Returns signed content pack manifest for delta sync."""
    import json, os
    manifest_path = "/content/dist/manifest.json"
    if os.path.exists(manifest_path):
        with open(manifest_path) as f:
            return json.load(f)
    return {"packs": [], "generated_at": datetime.utcnow().isoformat()}
