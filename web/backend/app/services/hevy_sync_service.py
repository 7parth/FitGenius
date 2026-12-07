"""
Hevy → FitGenius workout import service.

Fetches completed workouts from the Hevy API and inserts them as
WorkoutSession + WorkoutSessionExercise + ExercisePerformance rows.

Idempotent: workouts already imported (matched by hevy_workout_id) are skipped.
Read-only with respect to Hevy — no write operations on Hevy ever.
"""

from __future__ import annotations

import logging
import re
from datetime import UTC, datetime
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.models.exercise import DifficultyLevel, Exercise, ExerciseCategory
from app.models.workout import (
    ExercisePerformance,
    SessionStatus,
    WorkoutSession,
    WorkoutSessionExercise,
)
from app.services.hevy_client import HevyClient
from app.services.hevy_token_manager import get_valid_token

logger = logging.getLogger("fitgenius.hevy.sync")


def _slugify(name: str) -> str:
    slug = name.lower()
    slug = re.sub(r"[^a-z0-9]+", "-", slug)
    return slug.strip("-")[:200]


def _parse_dt(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except (ValueError, TypeError):
        return None


def _get_or_create_exercise(db: Session, hevy_ex: dict[str, Any]) -> Exercise:
    """
    Find an Exercise matching the Hevy exercise_template_id.
    If none exists, create a placeholder so sets can be linked.
    """
    template_id: str = hevy_ex.get("exercise_template_id", "")
    title: str = hevy_ex.get("title", "Unknown Exercise")

    # 1. Match by hevy_exercise_template_id (fastest after first import)
    if template_id:
        existing = db.query(Exercise).filter(Exercise.hevy_exercise_template_id == template_id).first()
        if existing:
            return existing

    # 2. Match by exact name in the FitGenius library
    existing = (
        db.query(Exercise).filter(Exercise.name == title, Exercise.is_active == True).first()  # noqa: E712
    )
    if existing:
        # Tag for fast future lookups
        if not existing.hevy_exercise_template_id and template_id:
            existing.hevy_exercise_template_id = template_id
            db.flush()
        return existing

    # 3. Create placeholder exercise
    slug_base = _slugify(title)
    slug = slug_base
    counter = 1
    while db.query(Exercise).filter(Exercise.slug == slug).first():
        slug = f"{slug_base}-{counter}"
        counter += 1

    ex = Exercise(
        name=title,
        slug=slug,
        description=f"Imported from Hevy (template {template_id})" if template_id else "Imported from Hevy",
        category=ExerciseCategory.strength,
        difficulty=DifficultyLevel.intermediate,
        primary_muscles=[],
        secondary_muscles=[],
        equipment_required=[],
        instructions=[],
        tips=[],
        hevy_exercise_template_id=template_id or None,
        is_active=True,
    )
    db.add(ex)
    db.flush()
    return ex


def _import_workout(db: Session, user_id: str, hevy_workout: dict[str, Any]) -> str:
    """Import a single Hevy workout. Returns 'imported' or 'skipped'."""
    hevy_id: str = hevy_workout.get("id", "")
    if not hevy_id:
        return "skipped"

    # Idempotency check
    if (
        db.query(WorkoutSession)
        .filter(
            WorkoutSession.user_id == user_id,
            WorkoutSession.hevy_workout_id == hevy_id,
        )
        .first()
    ):
        return "skipped"

    start_dt = _parse_dt(hevy_workout.get("start_time"))
    end_dt = _parse_dt(hevy_workout.get("end_time"))
    duration = None
    if start_dt and end_dt:
        duration = int((end_dt - start_dt).total_seconds())

    started_at = start_dt.isoformat() if start_dt else datetime.now(UTC).isoformat()
    completed_at = end_dt.isoformat() if end_dt else started_at
    title = hevy_workout.get("title") or "Hevy Workout"

    session = WorkoutSession(
        user_id=user_id,
        name=title,
        status=SessionStatus.completed,
        started_at=started_at,
        completed_at=completed_at,
        duration_seconds=duration,
        notes=hevy_workout.get("description"),
        hevy_workout_id=hevy_id,
    )
    db.add(session)
    db.flush()

    hevy_exercises: list[dict] = hevy_workout.get("exercises", [])
    total_volume = 0.0

    for order_idx, hevy_ex in enumerate(hevy_exercises):
        exercise = _get_or_create_exercise(db, hevy_ex)
        sets_data: list[dict] = hevy_ex.get("sets", [])

        se = WorkoutSessionExercise(
            session_id=session.id,
            exercise_id=exercise.id,
            order_index=order_idx,
            planned_sets=len(sets_data),
        )
        db.add(se)
        db.flush()

        for hevy_set in sets_data:
            reps = hevy_set.get("reps")
            weight_kg = hevy_set.get("weight_kg")
            duration_seconds = hevy_set.get("duration_seconds")
            rpe_raw = hevy_set.get("rpe")
            rpe = int(round(float(rpe_raw))) if rpe_raw is not None else None
            set_number = (hevy_set.get("index") or 0) + 1

            perf = ExercisePerformance(
                session_exercise_id=se.id,
                set_number=set_number,
                reps_completed=reps,
                weight_kg=weight_kg,
                duration_seconds=duration_seconds,
                rpe=rpe,
            )
            db.add(perf)

            if weight_kg and reps:
                total_volume += weight_kg * reps

    session.total_volume_kg = total_volume
    db.commit()
    return "imported"


async def sync_hevy_workouts(
    user_id: str,
    db: Session,
    http_client: httpx.AsyncClient | None = None,
) -> dict[str, int]:
    """
    Fetch all Hevy workouts for the user and import new ones.
    Returns {imported, skipped, errors}.
    """
    access_token = await get_valid_token(user_id, db, http_client)

    imported = 0
    skipped = 0
    errors = 0

    client = HevyClient(access_token=access_token, client=http_client)
    try:
        async for hevy_workout in client.iter_all_workouts(page_size=10):
            try:
                result = _import_workout(db, user_id, hevy_workout)
                if result == "imported":
                    imported += 1
                else:
                    skipped += 1
            except Exception as exc:
                logger.exception("Failed to import workout %s: %s", hevy_workout.get("id"), exc)
                errors += 1
    finally:
        if http_client is None:
            await client._client.aclose()

    return {"imported": imported, "skipped": skipped, "errors": errors}
