from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://vazhi:vazhipass@localhost:5432/vazhi"
    REDIS_URL: str = "redis://localhost:6379/0"
    SECRET_KEY: str = "dev-secret-key-change-in-prod"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "vazhiminio"
    MINIO_SECRET_KEY: str = "vazhiminio123"
    MINIO_BUCKET: str = "vazhi-content"
    MINIO_SECURE: bool = False

    BHASHINI_API_KEY: str = ""
    BHASHINI_BASE_URL: str = "https://dhruva-api.bhashini.gov.in"
    SARVAM_API_KEY: str = ""
    SARVAM_BASE_URL: str = "https://api.sarvam.ai"

    LLM_PROVIDER: str = "groq"  # groq | openai | ollama
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "llama3-8b-8192"
    LLM_BASE_URL: str = ""
    LLM_MAX_TOKENS: int = 512
    LLM_TIMEOUT_SECONDS: int = 15
    LLM_DAILY_CALLS_PER_STUDENT: int = 15

    EMBEDDING_MODEL: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"

    CONTENT_DB_PATH: str = "/content/dist/content.db"

    DEBUG: bool = False

    class Config:
        env_file = ".env"

settings = Settings()
