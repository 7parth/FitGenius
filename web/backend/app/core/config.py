from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_WEB_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    # Resolve the shared web/.env from this module location. A relative `.env`
    # silently failed when uvicorn was launched from web/backend rather than web/.
    model_config = SettingsConfigDict(env_file=_WEB_ROOT / ".env", extra="ignore")

    # App
    APP_NAME: str = "FitGenius API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "development"

    # Database
    # Required: web runtime data is hosted in Supabase PostgreSQL.
    DATABASE_URL: str

    # Auth / JWT
    SECRET_KEY: str = "change-me-in-production-use-long-random-string-here"
    ALGORITHM: str = "HS256"
    # Optional issuer for Supabase identities provisioned with matching local user IDs.
    SUPABASE_AUTH_ISSUER: str = ""
    SUPABASE_AUTH_PUBLIC_JWKS: str = ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # CORS
    FRONTEND_URL: str = "http://localhost:5173"
    ALLOWED_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    # Groq / LangChain — server-side ONLY, never expose to frontend
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "qwen/qwen3.8-27b"
    GROQ_VISION_MODEL: str = "qwen/qwen3.8-27b"
    GROQ_TTS_MODEL: str = "canopylabs/orpheus-v1-english"
    GROQ_TTS_VOICE: str = "troy"

    # OpenAI fallback — server-side ONLY, never expose to frontend
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    # Hevy OAuth — server-side ONLY, never expose to frontend
    HEVY_CLIENT_ID: str = ""
    HEVY_CLIENT_SECRET: str = ""
    HEVY_REDIRECT_URI: str = "http://localhost:8000/api/integrations/hevy/callback"
    HEVY_ENCRYPTION_KEY: str = ""  # URL-safe base64 Fernet key (generate: Fernet.generate_key().decode())
    HEVY_STATE_TTL_SECONDS: int = 300
    HEVY_API_BASE: str = "https://api.hevyapp.com"
    HEVY_AUTHORIZE_URL: str = "https://hevy.com/oauth/authorize"
    HEVY_TOKEN_URL: str = "https://hevy.com/api/token"

    # Rate limiting
    RATE_LIMIT_REGISTER: str = "5/minute"
    RATE_LIMIT_LOGIN: str = "10/minute"
    RATE_LIMIT_ACCOUNT_DELETE: str = "5/minute"
    POSE_REVIEW_RATE_LIMIT: str = "10/minute"
    POSE_VOICE_RATE_LIMIT: str = "24/minute"

    # ML model path
    ML_MODEL_PATH: str = "models/recommendation_model.pkl"

    @property
    def allowed_origins_list(self) -> list[str]:
        if self.ENVIRONMENT == "production":
            return [self.FRONTEND_URL]
        return self.ALLOWED_ORIGINS


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
