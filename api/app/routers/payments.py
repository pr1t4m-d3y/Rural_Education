"""Mock payment router — test mode only, clearly labelled."""
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.db import get_db
from app.models.community import Payment, Enrolment, Module

router = APIRouter()

class PaymentIntentRequest(BaseModel):
    student_id: str
    module_id: str
    guardian_upi: str
    idempotency_key: str

@router.post("/intents")
async def create_payment_intent(req: PaymentIntentRequest, db: AsyncSession = Depends(get_db)):
    """[TEST MODE] Create a payment intent. No real money is transferred."""
    existing = (await db.execute(
        select(Payment).where(Payment.idempotency_key == req.idempotency_key)
    )).scalar_one_or_none()
    if existing:
        return {"payment_id": existing.id, "state": existing.state, "test_mode": True}

    mod = (await db.execute(select(Module).where(Module.id == req.module_id))).scalar_one_or_none()
    if not mod:
        raise HTTPException(404, "Module not found")

    payment = Payment(
        idempotency_key=req.idempotency_key,
        payer_ref=req.guardian_upi,
        module_id=req.module_id,
        student_id=req.student_id,
        amount_inr=mod.price_inr,
        state="pending",
    )
    db.add(payment)
    await db.flush()
    return {"payment_id": payment.id, "amount_inr": mod.price_inr,
            "state": "pending", "test_mode": True,
            "message": "TEST MODE — guardian approval simulated. No real charge."}

@router.post("/webhook")
async def payment_webhook(payment_id: str, status: str, db: AsyncSession = Depends(get_db)):
    """[TEST MODE] Simulate payment callback. Idempotently activates enrolment."""
    payment = (await db.execute(select(Payment).where(Payment.id == payment_id))).scalar_one_or_none()
    if not payment:
        raise HTTPException(404, "Payment not found")
    if payment.state == "succeeded":
        return {"payment_id": payment_id, "state": "succeeded", "idempotent": True}

    payment.state = status
    if status == "succeeded":
        # Idempotently create enrolment
        existing_enrol = (await db.execute(
            select(Enrolment).where(Enrolment.student_id == payment.student_id,
                                    Enrolment.module_id == payment.module_id)
        )).scalar_one_or_none()
        if not existing_enrol:
            db.add(Enrolment(student_id=payment.student_id, module_id=payment.module_id, source="paid"))

    return {"payment_id": payment_id, "state": status}
