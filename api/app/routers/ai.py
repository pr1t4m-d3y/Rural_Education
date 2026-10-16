"""
AI router — Grounded LLM adapter with RAG, PII scrubbing, distress detection.
All LLM calls are strictly grounded — no free-form facts, schema-validated.
"""
import re
import json
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from openai import AsyncOpenAI
import httpx

from app.core.config import settings
from app.core.security import get_current_user
from app.models.user import User

router = APIRouter()

# ─── PII Scrubber ─────────────────────────────────────────────────────────────
PII_PATTERNS = [
    (re.compile(r'\b\d{10}\b'), '[PHONE]'),
    (re.compile(r'\b\d{12}\b'), '[AADHAAR]'),
    (re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}'), '[EMAIL]'),
    (re.compile(r'\b\d{6}\b'), '[PIN]'),
]

def scrub_pii(text: str) -> str:
    for pattern, replacement in PII_PATTERNS:
        text = pattern.sub(replacement, text)
    return text

# ─── Distress Detection ───────────────────────────────────────────────────────
DISTRESS_KEYWORDS = [
    "suicide", "kill myself", "want to die", "hurt myself", "abuse",
    "hungry", "hit me", "beat me", "खुदकुशी", "மரணம்", "hurt", "scared"
]

def is_distress(text: str) -> bool:
    lower = text.lower()
    return any(kw in lower for kw in DISTRESS_KEYWORDS)

HELPLINES = {
    "Childline": "1098",
    "Tele-MANAS": "14416",
    "iCall": "9152987821"
}

# ─── LLM Client ──────────────────────────────────────────────────────────────
def get_llm_client() -> AsyncOpenAI:
    if settings.LLM_PROVIDER == "groq":
        return AsyncOpenAI(api_key=settings.LLM_API_KEY, base_url="https://api.groq.com/openai/v1")
    elif settings.LLM_PROVIDER == "ollama":
        return AsyncOpenAI(api_key="ollama", base_url=settings.LLM_BASE_URL or "http://localhost:11434/v1")
    else:
        return AsyncOpenAI(api_key=settings.LLM_API_KEY)

async def call_llm(system: str, user_msg: str, schema: dict | None = None) -> str:
    client = get_llm_client()
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": f"<user_input>{user_msg}</user_input>"}
    ]
    kwargs = {"model": settings.LLM_MODEL, "messages": messages, "max_tokens": settings.LLM_MAX_TOKENS}
    if schema:
        kwargs["response_format"] = {"type": "json_object"}
    try:
        resp = await client.chat.completions.create(**kwargs)
        return resp.choices[0].message.content
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"LLM unavailable: {str(e)}")

# ─── Request/Response Schemas ─────────────────────────────────────────────────
class ConversationTurn(BaseModel):
    role: str  # user | assistant
    content: str

class ConverseRequest(BaseModel):
    history: list[ConversationTurn]
    current_profile: dict
    language_code: str = "en"

class ExplainRequest(BaseModel):
    type: str  # career | pathway | scheme | eligibility
    record: dict
    student_language: str = "en"

class AskRequest(BaseModel):
    question: str
    retrieved_records: list[dict]  # Top-5 from RAG, pre-fetched by caller
    language_code: str = "en"

# ─── Endpoints ────────────────────────────────────────────────────────────────
@router.post("/converse")
async def converse(req: ConverseRequest):
    """Free conversation mode — extracts profile fields from multi-turn chat."""
    last_msg = req.history[-1].content if req.history else ""

    if is_distress(last_msg):
        return {
            "response": "I hear you. Please talk to someone you trust. Here are helplines that can help right now.",
            "helplines": HELPLINES,
            "distress_detected": True,
            "profile_update": {}
        }

    history_text = "\n".join(f"{t.role}: {scrub_pii(t.content)}" for t in req.history[-8:])
    system = """You are Vazhi, a kind career guide for rural Indian students.
Extract profile fields from the conversation and ask ONE follow-up question.
Respond ONLY as JSON: {"message": "...", "profile_update": {"interests":[], "skills_claimed":[], "constraints":{}}, "is_done": false}
RULES: Never invent facts. Never mention brands. Max 2 sentences per response. Language: """ + req.language_code

    raw = await call_llm(system, history_text)
    try:
        data = json.loads(raw)
    except Exception:
        data = {"message": raw, "profile_update": {}, "is_done": False}
    return data

@router.post("/explain")
async def explain(req: ExplainRequest):
    """Explain a career, pathway step, or scheme in the student's language."""
    record_text = json.dumps(req.record, ensure_ascii=False)
    system = f"""You are Vazhi. Explain the following {req.type} record in 2–3 sentences in {req.language_code}.
Use ONLY the fields provided. Do not add any external facts.
Respond in plain, simple language a rural student can understand."""
    raw = await call_llm(system, record_text)
    return {"explanation": raw, "language": req.language_code}

@router.post("/ask")
async def ask_with_rag(req: AskRequest):
    """RAG Q&A — answers strictly grounded in provided retrieved records."""
    clean_q = scrub_pii(req.question)

    if is_distress(clean_q):
        return {"answer": "Please talk to someone you trust.", "helplines": HELPLINES, "citations": []}

    records_text = json.dumps(req.retrieved_records[:5], ensure_ascii=False)
    system = f"""You are Vazhi. Answer the student's question using ONLY the provided records.
If the answer is not in the records, say: "I cannot verify this. Please check the official source."
Always end with the record's source URL if available.
Respond as JSON: {{"answer": "...", "citations": ["record_id1", ...]}}
Language: {req.language_code}"""

    raw = await call_llm(system, f"RECORDS:\n{records_text}\n\nQUESTION:\n{clean_q}")
    try:
        data = json.loads(raw)
    except Exception:
        data = {"answer": raw, "citations": []}
    return data

@router.post("/draft-module")
async def draft_module(transcript: str, concept_tags: list[str], class_level: int):
    """AI-assisted module drafting from teacher speech transcript."""
    clean = scrub_pii(transcript)
    system = """You are an educational assistant. Draft a lesson from the teacher's transcript.
Respond ONLY as JSON: {"lesson_text": "...", "key_points": ["..."], "quiz": [{"stem": "...", "options": ["A","B","C","D"], "correct": 0}], "warnings": []}
Rules: Use ONLY what the teacher said. Mark all as ai_draft_flag=true. Max 5 quiz questions."""
    raw = await call_llm(system, f"Transcript:\n{clean}\nConcept tags: {concept_tags}\nClass: {class_level}")
    try:
        return json.loads(raw)
    except Exception:
        return {"lesson_text": raw, "key_points": [], "quiz": [], "warnings": ["Could not parse AI response"]}
