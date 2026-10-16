"""
Voice proxy router — STT (speech-to-text) and TTS (text-to-speech)
with cascading provider fallback: Bhashini → Sarvam → error
"""
import hashlib
import base64
from fastapi import APIRouter, HTTPException, File, UploadFile, Form
from fastapi.responses import Response
from pydantic import BaseModel
import httpx

from app.core.config import settings

router = APIRouter()

# In-memory TTS cache (use Redis in production)
_tts_cache: dict[str, bytes] = {}

class STTRequest(BaseModel):
    language_code: str  # e.g. "ta-IN", "en-IN"
    audio_base64: str   # Opus mono 16kHz base64 encoded

class STTResponse(BaseModel):
    transcript: str
    confidence: float
    provider: str

class TTSRequest(BaseModel):
    text: str
    language_code: str  # e.g. "ta-IN", "en-IN"
    voice_gender: str = "female"

async def _bhashini_stt(audio_bytes: bytes, lang: str) -> tuple[str, float]:
    if not settings.BHASHINI_API_KEY:
        raise ValueError("No Bhashini key")
    async with httpx.AsyncClient(timeout=8.0) as client:
        payload = {
            "pipelineTasks": [{"taskType": "asr", "config": {"language": {"sourceLanguage": lang}}}],
            "inputData": {"audio": [{"audioContent": base64.b64encode(audio_bytes).decode()}]}
        }
        resp = await client.post(
            f"{settings.BHASHINI_BASE_URL}/services/inference/pipeline",
            json=payload,
            headers={"Authorization": settings.BHASHINI_API_KEY}
        )
        resp.raise_for_status()
        data = resp.json()
        transcript = data["pipelineResponse"][0]["output"][0]["source"]
        return transcript, 0.85

async def _sarvam_stt(audio_bytes: bytes, lang: str) -> tuple[str, float]:
    if not settings.SARVAM_API_KEY:
        raise ValueError("No Sarvam key")
    async with httpx.AsyncClient(timeout=8.0) as client:
        files = {"file": ("audio.ogg", audio_bytes, "audio/ogg")}
        data = {"language_code": lang, "model": "saarika:v1"}
        resp = await client.post(
            f"{settings.SARVAM_BASE_URL}/speech-to-text",
            files=files, data=data,
            headers={"api-subscription-key": settings.SARVAM_API_KEY}
        )
        resp.raise_for_status()
        return resp.json().get("transcript", ""), 0.80

@router.post("/stt", response_model=STTResponse)
async def speech_to_text(req: STTRequest):
    audio_bytes = base64.b64decode(req.audio_base64)
    lang = req.language_code

    for provider_fn, name in [(_bhashini_stt, "bhashini"), (_sarvam_stt, "sarvam")]:
        try:
            transcript, confidence = await provider_fn(audio_bytes, lang)
            return STTResponse(transcript=transcript, confidence=confidence, provider=name)
        except Exception:
            continue

    raise HTTPException(status_code=503, detail="All STT providers unavailable. Use tap mode.")

async def _bhashini_tts(text: str, lang: str) -> bytes:
    if not settings.BHASHINI_API_KEY:
        raise ValueError("No Bhashini key")
    async with httpx.AsyncClient(timeout=8.0) as client:
        payload = {
            "pipelineTasks": [{"taskType": "tts", "config": {
                "language": {"sourceLanguage": lang},
                "gender": "female", "samplingRate": 16000
            }}],
            "inputData": {"input": [{"source": text}]}
        }
        resp = await client.post(
            f"{settings.BHASHINI_BASE_URL}/services/inference/pipeline",
            json=payload,
            headers={"Authorization": settings.BHASHINI_API_KEY}
        )
        resp.raise_for_status()
        audio_b64 = resp.json()["pipelineResponse"][0]["audio"][0]["audioContent"]
        return base64.b64decode(audio_b64)

async def _sarvam_tts(text: str, lang: str) -> bytes:
    if not settings.SARVAM_API_KEY:
        raise ValueError("No Sarvam key")
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.post(
            f"{settings.SARVAM_BASE_URL}/text-to-speech",
            json={"inputs": [text], "target_language_code": lang, "speaker": "meera", "model": "bulbul:v1"},
            headers={"api-subscription-key": settings.SARVAM_API_KEY}
        )
        resp.raise_for_status()
        return base64.b64decode(resp.json()["audios"][0])

@router.post("/tts")
async def text_to_speech(req: TTSRequest):
    cache_key = hashlib.sha256(f"{req.text}:{req.language_code}".encode()).hexdigest()
    if cache_key in _tts_cache:
        return Response(content=_tts_cache[cache_key], media_type="audio/ogg")

    for provider_fn, name in [(_bhashini_tts, "bhashini"), (_sarvam_tts, "sarvam")]:
        try:
            audio = await provider_fn(req.text, req.language_code)
            _tts_cache[cache_key] = audio
            return Response(content=audio, media_type="audio/ogg")
        except Exception:
            continue

    raise HTTPException(status_code=503, detail="All TTS providers unavailable.")
