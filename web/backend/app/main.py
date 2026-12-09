import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api import (
    admin,
    auth,
    coach,
    exercises,
    gamification,
    integrations,
    notifications,
    nutrition,
    pose,
    profile,
    onboarding,
    progress,
    recommendations,
    wearables,
    workouts,
)
from app.core.config import settings
from app.core.limiter import limiter
from app.core.startup_checks import secret_key_is_placeholder, validate_database_url

logger = logging.getLogger("fitgenius")


# ── App ───────────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(application: "FastAPI"):
    """Startup validation and graceful shutdown."""
    warnings = []
    secret_is_placeholder = secret_key_is_placeholder(settings.SECRET_KEY)
    if settings.ENVIRONMENT == "production" and secret_is_placeholder:
        raise RuntimeError(
            "SECRET_KEY must be a non-placeholder value of at least 64 characters in production"
        )
    if secret_is_placeholder:
        warnings.append("SECRET_KEY is using a default value — change before deploying")

    if settings.ENVIRONMENT != "test":
        validate_database_url(settings.DATABASE_URL)

    if not settings.GROQ_API_KEY and not settings.OPENAI_API_KEY and settings.ENVIRONMENT == "production":
        warnings.append(
            "Neither GROQ_API_KEY nor OPENAI_API_KEY is set — AI Coach will use simulated responses"
        )
    for w in warnings:
        logger.warning("⚠️  CONFIG: %s", w)
    logger.info("✅ FitGenius API v%s starting in %s mode", settings.APP_VERSION, settings.ENVIRONMENT)
    yield
    logger.info("FitGenius API shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/api/docs" if settings.DEBUG else None,
    redoc_url="/api/redoc" if settings.DEBUG else None,
    openapi_url="/api/openapi.json" if settings.DEBUG else None,
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Security headers middleware ───────────────────────────────────────────────
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/nutrition/"):
        response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    return response


# ── Request ID + timing middleware ────────────────────────────────────────────
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    import uuid as _uuid

    request_id = request.headers.get("X-Request-ID", str(_uuid.uuid4())[:8])
    start = time.perf_counter()
    response = await call_next(request)
    elapsed = time.perf_counter() - start
    response.headers["X-Process-Time"] = f"{elapsed:.4f}"
    response.headers["X-Request-ID"] = request_id
    return response


# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(profile.router, prefix="/api/profile", tags=["Profile"])
app.include_router(onboarding.router, prefix="/api/onboarding", tags=["Onboarding"])
app.include_router(exercises.router, prefix="/api/exercises", tags=["Exercises"])
app.include_router(workouts.router, prefix="/api/workouts", tags=["Workouts"])
app.include_router(recommendations.router, prefix="/api/recommendations", tags=["Recommendations"])
app.include_router(gamification.router, prefix="/api/gamification", tags=["Gamification"])
app.include_router(progress.router, prefix="/api/progress", tags=["Progress"])
app.include_router(coach.router, prefix="/api/coach", tags=["Coach"])
app.include_router(pose.router, prefix="/api/pose", tags=["Pose"])
app.include_router(wearables.router, prefix="/api/wearables", tags=["Wearables"])
app.include_router(notifications.router, prefix="/api/notifications", tags=["Notifications"])
app.include_router(nutrition.router, prefix="/api/nutrition", tags=["Nutrition"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])
app.include_router(integrations.router, prefix="/api/integrations", tags=["Integrations"])


# ── Health check ──────────────────────────────────────────────────────────────
@app.get("/api/health", tags=["Health"])
async def health_check():
    import sqlalchemy

    from app.core.database import engine

    status = {"status": "ok", "version": settings.APP_VERSION, "checks": {}}

    # DB check
    try:
        with engine.connect() as conn:
            conn.execute(sqlalchemy.text("SELECT 1"))
        status["checks"]["database"] = "ok"
    except Exception as e:
        status["checks"]["database"] = (
            "error" if settings.ENVIRONMENT == "production" else f"error: {str(e)[:80]}"
        )
        status["status"] = "degraded"

    return status


# ── Global exception handler ──────────────────────────────────────────────────
@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    if request.url.path.startswith("/api/nutrition/"):
        logger.error("nutrition_request_failed status=500")
    else:
        logger.exception("Unhandled exception on %s %s", request.method, request.url)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred."},
    )
