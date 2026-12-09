import base64
import logging
from datetime import UTC, datetime

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.core.limiter import limiter
from app.models.exercise import Exercise
from app.models.user import User
from app.models.workout import ExercisePerformance, SessionStatus, WorkoutSession, WorkoutSessionExercise
from app.schemas.pose_review import SetReviewRequest, SetReviewResponse
from app.services.pose_review_service import get_set_review

router = APIRouter()
logger = logging.getLogger(__name__)


class PoseSessionRecord(BaseModel):
    session_exercise_id: str | None = None
    exercise_key: str | None = None
    set_number: int = Field(ge=1)
    pose_score: float = Field(ge=0, le=100)
    reps_completed: int = Field(default=0, ge=0)
    feedback: str | None = None


class PoseSessionResponse(BaseModel):
    session_exercise_id: str
    exercise_name: str
    set_number: int
    pose_score: float
    reps_completed: int | None = None
    feedback: str | None
    recorded_at: str
    session_id: str | None = None


class PoseVoiceRequest(BaseModel):
    text: str = Field(min_length=1, max_length=200)


@router.post("/voice", response_class=Response)
@limiter.limit(settings.POSE_VOICE_RATE_LIMIT)
async def speak_pose_cue(
    request: Request,
    body: PoseVoiceRequest,
    current_user: User = Depends(get_current_active_user),
):
    """Generate a short English coaching cue with the configured Groq voice."""
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="Voice cue text cannot be blank")
    if not settings.GROQ_API_KEY:
        raise HTTPException(status_code=503, detail="Pose voice service is not configured")

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            result = await client.post(
                "https://api.groq.com/openai/v1/audio/speech",
                headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                json={
                    "model": settings.GROQ_TTS_MODEL,
                    "voice": settings.GROQ_TTS_VOICE,
                    "input": text,
                    "response_format": "wav",
                },
            )
            if not result.is_success:
                message = "upstream returned an error"
                try:
                    payload = result.json()
                    error = payload.get("error", {}) if isinstance(payload, dict) else {}
                    if isinstance(error, dict) and isinstance(error.get("message"), str):
                        message = " ".join(error["message"].split())[:300]
                except ValueError:
                    pass
                logger.error("Groq pose TTS failed: status=%s detail=%s", result.status_code, message)
                raise HTTPException(status_code=502, detail="Pose voice service is unavailable")
    except httpx.TimeoutException as exc:
        logger.warning("Groq pose TTS request timed out")
        raise HTTPException(status_code=504, detail="Pose voice service timed out") from exc
    except httpx.HTTPError as exc:
        logger.error("Groq pose TTS transport failed: %s", type(exc).__name__)
        raise HTTPException(status_code=502, detail="Pose voice service is unavailable") from exc

    if not result.content:
        raise HTTPException(status_code=502, detail="Pose voice service returned empty audio")
    return Response(
        content=result.content,
        media_type="audio/wav",
        headers={"Cache-Control": "no-store"},
    )


@router.post("/sessions/record", response_model=PoseSessionResponse, status_code=201)
async def record_pose(
    body: PoseSessionRecord,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Store a pose analysis score for a set. Called from the frontend after MediaPipe analysis."""
    session_id = None
    se = None
    if body.session_exercise_id:
        se = (
            db.query(WorkoutSessionExercise)
            .join(WorkoutSession)
            .filter(
                WorkoutSessionExercise.id == body.session_exercise_id,
                WorkoutSession.user_id == current_user.id,
            )
            .first()
        )
        if not se:
            raise HTTPException(status_code=404, detail="Session exercise not found")
        session_id = se.session_id
    elif body.exercise_key:
        exercise = (
            db.query(Exercise)
            .filter(
                Exercise.pose_model_key == body.exercise_key,
                Exercise.supports_pose_analysis == True,  # noqa: E712
                Exercise.is_active == True,  # noqa: E712
            )
            .first()
        )
        if not exercise:
            raise HTTPException(status_code=404, detail="Pose-supported exercise not found")
        now = datetime.now(UTC).isoformat()
        session = WorkoutSession(
            user_id=current_user.id,
            name=f"Pose session: {exercise.name}",
            status=SessionStatus.in_progress,
            started_at=now,
        )
        db.add(session)
        db.flush()
        se = WorkoutSessionExercise(
            session_id=session.id,
            exercise_id=exercise.id,
            order_index=0,
            planned_sets=4,
            planned_reps=12,
            rest_seconds=90,
        )
        db.add(se)
        db.flush()
        session_id = session.id
    if not se:
        raise HTTPException(status_code=404, detail="Session exercise not found")
    if se.session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    if se.session.status != SessionStatus.in_progress:
        raise HTTPException(status_code=400, detail="Pose session is no longer in progress")

    # Upsert performance row with pose score
    perf = (
        db.query(ExercisePerformance)
        .filter(
            ExercisePerformance.session_exercise_id == se.id,
            ExercisePerformance.set_number == body.set_number,
        )
        .first()
    )
    now_iso = datetime.now(UTC).isoformat()
    if perf:
        perf.pose_score = body.pose_score
        perf.reps_completed = body.reps_completed
        perf.notes = body.feedback
    else:
        perf = ExercisePerformance(
            session_exercise_id=se.id,
            set_number=body.set_number,
            reps_completed=body.reps_completed,
            pose_score=body.pose_score,
            notes=body.feedback,
        )
        db.add(perf)

    db.commit()
    return PoseSessionResponse(
        session_exercise_id=se.id,
        exercise_name=se.exercise.name,
        set_number=body.set_number,
        pose_score=body.pose_score,
        reps_completed=body.reps_completed,
        feedback=body.feedback,
        recorded_at=now_iso,
        session_id=session_id,
    )


@router.get("/sessions/history", response_model=list[PoseSessionResponse])
async def get_pose_history(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Return all sets with pose scores for this user."""
    perfs = (
        db.query(ExercisePerformance)
        .join(WorkoutSessionExercise)
        .join(WorkoutSession)
        .filter(
            WorkoutSession.user_id == current_user.id,
            ExercisePerformance.pose_score.isnot(None),
        )
        .order_by(func.coalesce(WorkoutSession.completed_at, WorkoutSession.started_at).desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return [
        PoseSessionResponse(
            session_exercise_id=p.session_exercise_id,
            exercise_name=p.session_exercise.exercise.name,
            set_number=p.set_number,
            pose_score=p.pose_score,
            reps_completed=p.reps_completed,
            feedback=p.notes,
            recorded_at=p.session_exercise.session.completed_at or "",
        )
        for p in perfs
    ]


@router.post("/review/set", response_model=SetReviewResponse)
@limiter.limit(settings.POSE_REVIEW_RATE_LIMIT)
async def review_set(
    request: Request,
    body: SetReviewRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Return an AI coaching review for a completed set."""
    # Validate image consent
    if body.image_frames and not body.image_consent:
        raise HTTPException(
            status_code=400,
            detail="image_consent must be true when image_frames are provided",
        )
    # Validate per-frame size (each decoded frame must be ≤ 500 KB)
    for i, frame in enumerate(body.image_frames):
        try:
            decoded = base64.b64decode(frame, validate=True)
        except Exception as exc:
            raise HTTPException(status_code=422, detail=f"Frame {i} is not valid base64") from exc
        if len(decoded) > 500 * 1024:
            raise HTTPException(
                status_code=413,
                detail=f"Frame {i} exceeds 500 KB limit",
            )
    return await get_set_review(body, current_user)
