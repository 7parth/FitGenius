"""
Hevy -> FitGenius workout import service.

Fetches completed workouts from the Hevy API and inserts them as
WorkoutSession + WorkoutSessionExercise + ExercisePerformance rows.

Optimizations:
- Separates async HTTP pagination from synchronous SQLAlchemy persistence so
  blocking DB calls never stall the FastAPI event loop or pooled HTTP sockets.
- Preloads existing hevy_workout_id rows, Exercise template/name mappings, and
  slugs in batched queries to eliminate N+1 round-trips against remote Postgres.
- Generates client-side UUIDs to eliminate per-row db.flush() calls and commits
  in batches.

Idempotent: workouts already imported (matched by hevy_workout_id) are skipped.
Read-only with respect to Hevy — no write operations on Hevy ever.
"""

from __future__ import annotations

import logging
import re
import uuid
from datetime import UTC, datetime
from typing import Any

import anyio
import httpx
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.exercise import DifficultyLevel, Exercise, ExerciseCategory
from app.models.hevy import HevyConnection
from app.models.workout import (
    ExercisePerformance,
    SessionStatus,
    WorkoutSession,
    WorkoutSessionExercise,
)
from app.services.hevy_client import HevyClient
from app.services.hevy_token_manager import get_valid_token

logger = logging.getLogger("fitgenius.hevy.sync")

_IN_CHUNK_SIZE = 400
_COMMIT_BATCH_SIZE = 50


def _slugify(name: str) -> str:
    slug = name.lower()
    slug = re.sub(r"[^a-z0-9]+", "-", slug)
    return slug.strip("-")[:200] or "imported-exercise"


def _parse_dt(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except (ValueError, TypeError):
        return None


def _chunked(items: list[str], size: int = _IN_CHUNK_SIZE):
    for i in range(0, len(items), size):
        yield items[i : i + size]


def _load_existing_workout_ids(
    db: Session,
    user_id: str,
    candidate_ids: list[str],
) -> set[str]:
    """Load already-imported hevy_workout_id values for the user in batched queries."""
    existing: set[str] = set()
    for chunk in _chunked(candidate_ids):
        rows = db.scalars(
            select(WorkoutSession.hevy_workout_id).where(
                WorkoutSession.user_id == user_id,
                WorkoutSession.hevy_workout_id.in_(chunk),
            )
        ).all()
        existing.update(row for row in rows if row)
    return existing


def _build_exercise_cache(
    db: Session,
    workouts: list[dict[str, Any]],
) -> tuple[dict[str, Exercise], dict[str, Exercise], set[str], list[Exercise]]:
    """
    Preload matching Exercise rows and resolve/create any missing placeholders in batch.

    Returns (by_template_id, by_name, used_slugs, newly_created_exercises).
    """
    template_ids: list[str] = []
    titles: list[str] = []
    seen_tpls: set[str] = set()
    seen_titles: set[str] = set()

    for w in workouts:
        for hevy_ex in w.get("exercises", []):
            tpl_id = (hevy_ex.get("exercise_template_id") or "").strip()
            title = hevy_ex.get("title") or "Unknown Exercise"
            if tpl_id and tpl_id not in seen_tpls:
                seen_tpls.add(tpl_id)
                template_ids.append(tpl_id)
            if title and title not in seen_titles:
                seen_titles.add(title)
                titles.append(title)

    by_template_id: dict[str, Exercise] = {}
    by_name: dict[str, Exercise] = {}

    for chunk in _chunked(template_ids):
        for ex in db.scalars(
            select(Exercise).where(Exercise.hevy_exercise_template_id.in_(chunk))
        ).all():
            if ex.hevy_exercise_template_id:
                by_template_id[ex.hevy_exercise_template_id] = ex
            by_name.setdefault(ex.name, ex)

    missing_titles = [t for t in titles if t not in by_name]
    for chunk in _chunked(missing_titles):
        for ex in db.scalars(
            select(Exercise).where(Exercise.name.in_(chunk), Exercise.is_active.is_(True))
        ).all():
            by_name[ex.name] = ex
            if ex.hevy_exercise_template_id:
                by_template_id.setdefault(ex.hevy_exercise_template_id, ex)

    # Tag active name matches with template_id when absent, and collect missing specs.
    missing_specs: list[tuple[str, str]] = []
    queued_keys: set[tuple[str, str]] = set()
    for w in workouts:
        for hevy_ex in w.get("exercises", []):
            tpl_id = (hevy_ex.get("exercise_template_id") or "").strip()
            title = hevy_ex.get("title") or "Unknown Exercise"
            matched = by_template_id.get(tpl_id) if tpl_id else None
            if not matched:
                matched = by_name.get(title)
                if matched and tpl_id:
                    if not matched.hevy_exercise_template_id:
                        matched.hevy_exercise_template_id = tpl_id
                    by_template_id.setdefault(tpl_id, matched)
            if not matched:
                spec_key = (tpl_id, title)
                if spec_key not in queued_keys:
                    queued_keys.add(spec_key)
                    missing_specs.append(spec_key)

    used_slugs: set[str] = set()
    new_exercises: list[Exercise] = []
    if missing_specs:
        base_slugs = list({_slugify(title) for _, title in missing_specs})
        for chunk in _chunked(base_slugs):
            slug_filters = [Exercise.slug.like(f"{base}%") for base in chunk]
            used_slugs.update(
                db.scalars(select(Exercise.slug).where(or_(*slug_filters))).all()
            )

        for tpl_id, title in missing_specs:
            # Re-check in case an earlier missing spec created the same template/title
            existing = (by_template_id.get(tpl_id) if tpl_id else None) or by_name.get(title)
            if existing:
                if tpl_id and tpl_id not in by_template_id:
                    by_template_id[tpl_id] = existing
                continue

            slug_base = _slugify(title)
            slug = slug_base
            counter = 1
            while slug in used_slugs:
                slug = f"{slug_base}-{counter}"
                counter += 1
            used_slugs.add(slug)

            ex = Exercise(
                id=str(uuid.uuid4()),
                name=title,
                slug=slug,
                description=(
                    f"Imported from Hevy (template {tpl_id})"
                    if tpl_id
                    else "Imported from Hevy"
                ),
                category=ExerciseCategory.strength,
                difficulty=DifficultyLevel.intermediate,
                primary_muscles=[],
                secondary_muscles=[],
                equipment_required=[],
                instructions=[],
                tips=[],
                hevy_exercise_template_id=tpl_id or None,
                is_active=True,
            )
            new_exercises.append(ex)
            by_name[title] = ex
            if tpl_id:
                by_template_id[tpl_id] = ex

    return by_template_id, by_name, used_slugs, new_exercises


def _build_workout_objects(
    user_id: str,
    hevy_workout: dict[str, Any],
    by_template_id: dict[str, Exercise],
    by_name: dict[str, Exercise],
) -> list[Any]:
    """Construct WorkoutSession, WorkoutSessionExercise, and ExercisePerformance objects."""
    hevy_id: str = hevy_workout["id"]
    start_dt = _parse_dt(hevy_workout.get("start_time"))
    end_dt = _parse_dt(hevy_workout.get("end_time"))
    duration = int((end_dt - start_dt).total_seconds()) if (start_dt and end_dt) else None

    started_at = start_dt.isoformat() if start_dt else datetime.now(UTC).isoformat()
    completed_at = end_dt.isoformat() if end_dt else started_at
    title = hevy_workout.get("title") or "Hevy Workout"

    session_id = str(uuid.uuid4())
    session = WorkoutSession(
        id=session_id,
        user_id=user_id,
        name=title,
        status=SessionStatus.completed,
        started_at=started_at,
        completed_at=completed_at,
        duration_seconds=duration,
        notes=hevy_workout.get("description"),
        hevy_workout_id=hevy_id,
    )

    objects: list[Any] = [session]
    total_volume = 0.0

    for order_idx, hevy_ex in enumerate(hevy_workout.get("exercises", [])):
        tpl_id = (hevy_ex.get("exercise_template_id") or "").strip()
        ex_title = hevy_ex.get("title") or "Unknown Exercise"
        exercise = (by_template_id.get(tpl_id) if tpl_id else None) or by_name[ex_title]

        sets_data: list[dict[str, Any]] = hevy_ex.get("sets", [])
        se_id = str(uuid.uuid4())
        se = WorkoutSessionExercise(
            id=se_id,
            session_id=session_id,
            exercise_id=exercise.id,
            order_index=order_idx,
            planned_sets=len(sets_data),
        )
        objects.append(se)

        for hevy_set in sets_data:
            reps = hevy_set.get("reps")
            weight_kg = hevy_set.get("weight_kg")
            duration_seconds = hevy_set.get("duration_seconds")
            rpe_raw = hevy_set.get("rpe")
            rpe = int(round(float(rpe_raw))) if rpe_raw is not None else None
            set_number = (hevy_set.get("index") or 0) + 1

            objects.append(
                ExercisePerformance(
                    id=str(uuid.uuid4()),
                    session_exercise_id=se_id,
                    set_number=set_number,
                    reps_completed=reps,
                    weight_kg=weight_kg,
                    duration_seconds=duration_seconds,
                    rpe=rpe,
                )
            )

            if weight_kg and reps:
                total_volume += weight_kg * reps

    session.total_volume_kg = total_volume
    return objects


def _import_workouts_batch(
    db: Session,
    user_id: str,
    hevy_workouts: list[dict[str, Any]],
) -> dict[str, int]:
    """
    Persist fetched Hevy workouts using batched DB lookups and chunked commits.

    Runs inside a worker thread via anyio.to_thread.run_sync when invoked from
    async sync_hevy_workouts.
    """
    skipped = 0
    errors = 0
    deduped: list[dict[str, Any]] = []
    seen_payload_ids: set[str] = set()

    for workout in hevy_workouts:
        hevy_id = workout.get("id")
        if not hevy_id or not isinstance(hevy_id, str):
            skipped += 1
            continue
        if hevy_id in seen_payload_ids:
            skipped += 1
            continue
        seen_payload_ids.add(hevy_id)
        deduped.append(workout)

    if not deduped:
        return {"imported": 0, "skipped": skipped, "errors": 0}

    existing_ids = _load_existing_workout_ids(db, user_id, list(seen_payload_ids))
    to_import = [w for w in deduped if w["id"] not in existing_ids]
    skipped += len(deduped) - len(to_import)

    if not to_import:
        return {"imported": 0, "skipped": skipped, "errors": 0}

    by_template_id, by_name, _, new_exercises = _build_exercise_cache(db, to_import)
    if new_exercises:
        db.add_all(new_exercises)
    # Flush new exercises and any updated template tags once before workout batches.
    db.flush()

    imported = 0
    for chunk_start in range(0, len(to_import), _COMMIT_BATCH_SIZE):
        batch = to_import[chunk_start : chunk_start + _COMMIT_BATCH_SIZE]
        pending_per_workout: list[tuple[dict[str, Any], list[Any]]] = []

        for workout in batch:
            try:
                objs = _build_workout_objects(user_id, workout, by_template_id, by_name)
                pending_per_workout.append((workout, objs))
            except Exception as exc:
                logger.exception("Failed to prepare workout %s: %s", workout.get("id"), exc)
                errors += 1

        if not pending_per_workout:
            continue

        batch_objects: list[Any] = []
        for _, objs in pending_per_workout:
            batch_objects.extend(objs)

        try:
            db.add_all(batch_objects)
            db.commit()
            imported += len(pending_per_workout)
        except Exception as batch_exc:
            db.rollback()
            logger.warning(
                "Hevy batch commit failed (%s); falling back to per-workout commits",
                batch_exc,
            )
            # Re-resolve any missing placeholders cleanly per workout in isolation.
            by_template_id, by_name, _, recovery_ex = _build_exercise_cache(
                db, [w for w, _ in pending_per_workout]
            )
            if recovery_ex:
                db.add_all(recovery_ex)
                db.commit()

            for workout, _ in pending_per_workout:
                try:
                    objs = _build_workout_objects(user_id, workout, by_template_id, by_name)
                    db.add_all(objs)
                    db.commit()
                    imported += 1
                except Exception as exc:
                    db.rollback()
                    logger.exception(
                        "Failed to import workout %s: %s", workout.get("id"), exc
                    )
                    errors += 1

    return {"imported": imported, "skipped": skipped, "errors": errors}


async def sync_hevy_workouts(
    user_id: str,
    db: Session,
    http_client: httpx.AsyncClient | None = None,
    conn: HevyConnection | None = None,
) -> dict[str, int]:
    """
    Fetch all Hevy workouts for the user and import new ones cleanly.
    Returns {imported, skipped, errors}.
    """
    access_token = await get_valid_token(user_id, db, http_client, conn=conn)

    client = HevyClient(access_token=access_token, client=http_client)
    try:
        hevy_workouts = await client.fetch_all_workouts(page_size=10, max_concurrency=3)
    finally:
        if http_client is None:
            await client._client.aclose()

    if not hevy_workouts:
        return {"imported": 0, "skipped": 0, "errors": 0}

    return await anyio.to_thread.run_sync(_import_workouts_batch, db, user_id, hevy_workouts)
