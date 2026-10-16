from fastapi import APIRouter, Query, Depends
from pydantic import BaseModel
from app.services.engines import evaluate_eligibility

router = APIRouter()

class EligibilityCheckRequest(BaseModel):
    opportunity_id: str
    student_attributes: dict  # class_level, state, gender, family_income_inr, social_category, marks_pct

@router.get("/")
async def list_opportunities(
    state: str | None = None,
    type: str | None = None,
    limit: int = Query(20, le=100)
):
    import json, os
    path = "/content/dist/opportunities.json"
    if not os.path.exists(path):
        return []
    with open(path) as f:
        opps = json.load(f)
    if state:
        opps = [o for o in opps if not o.get("state_scope") or state in o.get("state_scope", [])]
    if type:
        opps = [o for o in opps if o.get("type") == type]
    return opps[:limit]

@router.post("/eligibility/check")
async def check_eligibility(req: EligibilityCheckRequest):
    import json, os
    path = "/content/dist/opportunities.json"
    if not os.path.exists(path):
        return {"result": "NEED_MORE_INFO", "missing_fields": [], "message": "Content not available"}
    with open(path) as f:
        opps = json.load(f)
    opp = next((o for o in opps if o.get("id") == req.opportunity_id), None)
    if not opp:
        from fastapi import HTTPException
        raise HTTPException(404, "Opportunity not found")

    result, missing = evaluate_eligibility(opp.get("eligibility_rules", {}), req.student_attributes)
    return {
        "result": result,
        "missing_fields": missing,
        "opportunity_id": req.opportunity_id,
        "opportunity_title": opp.get("title", ""),
        "source_url": opp.get("source_url"),
        "last_verified_at": opp.get("last_verified_at"),
    }
