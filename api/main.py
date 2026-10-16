from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.core.db import init_db
from app.routers import auth, sync, voice, ai, careers, opportunities, learn, classes, community, payments, partners, doorcard, admin

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(
    title="Vazhi API",
    description="Learning-to-Livelihood Companion for Rural India",
    version="1.0.0",
    lifespan=lifespan,
    openapi_url="/v1/openapi.json",
    docs_url="/v1/docs",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/v1/auth", tags=["auth"])
app.include_router(sync.router, prefix="/v1", tags=["sync"])
app.include_router(voice.router, prefix="/v1/voice", tags=["voice"])
app.include_router(ai.router, prefix="/v1/ai", tags=["ai"])
app.include_router(careers.router, prefix="/v1/careers", tags=["careers"])
app.include_router(opportunities.router, prefix="/v1/opportunities", tags=["opportunities"])
app.include_router(learn.router, prefix="/v1/learn", tags=["learn"])
app.include_router(classes.router, prefix="/v1/classes", tags=["classes"])
app.include_router(community.router, prefix="/v1/community", tags=["community"])
app.include_router(payments.router, prefix="/v1/payments", tags=["payments"])
app.include_router(partners.router, prefix="/v1/partners", tags=["partners"])
app.include_router(doorcard.router, prefix="/v1/doorcard", tags=["doorcard"])
app.include_router(admin.router, prefix="/v1/admin", tags=["admin"])

@app.get("/health")
async def health():
    return {"status": "ok", "service": "vazhi-api"}
