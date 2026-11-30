from pydantic import BaseModel, Field

from .exercise import ExerciseResponse

# ── Template schemas ──────────────────────────────────────────────────────────


class TemplateExerciseResponse(BaseModel):
    id: str
    exercise_id: str
    order_index: int
    sets: int
    reps: int | None
    duration_seconds: int | None
    rest_seconds: int
    notes: str | None
    exercise: ExerciseResponse

    model_config = {"from_attributes": True}


class WorkoutTemplateResponse(BaseModel):
    id: str
    name: str
    description: str | None
    difficulty: str
    category: str
    estimated_duration_minutes: int
    fitness_goals: list[str]
    required_equipment: list[str]
    accessibility_tags: list[str]
    exercises: list[TemplateExerciseResponse]

    model_config = {"from_attributes": True}


# ── Session schemas ───────────────────────────────────────────────────────────


class PlannedSessionExerciseRequest(BaseModel):
    exercise_id: str
    sets: int = Field(3, ge=1, le=50)
    reps: int | None = Field(None, ge=1, le=1000)
    duration_seconds: int | None = Field(None, ge=1, le=86400)
    rest_seconds: int = Field(60, ge=0, le=3600)


class StartSessionRequest(BaseModel):
    template_id: str | None = None
    name: str | None = Field(None, max_length=200)
    exercises: list[PlannedSessionExerciseRequest] = Field(default_factory=list, max_length=50)


class LogSetRequest(BaseModel):
    set_number: int = Field(..., ge=1)
    reps_completed: int | None = Field(None, ge=0)
    duration_seconds: int | None = Field(None, ge=0)
    weight_kg: float | None = Field(None, ge=0)
    rpe: int | None = Field(None, ge=1, le=10)
    pose_score: float | None = Field(None, ge=0, le=100)
    notes: str | None = None


class SwapExerciseRequest(BaseModel):
    session_exercise_id: str
    new_exercise_id: str


class PerformanceResponse(BaseModel):
    id: str
    set_number: int
    reps_completed: int | None
    duration_seconds: int | None
    weight_kg: float | None
    rpe: int | None
    pose_score: float | None
    notes: str | None

    model_config = {"from_attributes": True}


class SessionExerciseResponse(BaseModel):
    id: str
    exercise_id: str
    order_index: int
    planned_sets: int
    planned_reps: int | None
    planned_duration_seconds: int | None
    rest_seconds: int
    is_substituted: bool
    exercise: ExerciseResponse
    performances: list[PerformanceResponse]

    model_config = {"from_attributes": True}


class WorkoutSessionResponse(BaseModel):
    id: str
    user_id: str
    template_id: str | None
    name: str
    status: str
    started_at: str | None
    completed_at: str | None
    duration_seconds: int | None
    total_volume_kg: float
    total_calories: float
    notes: str | None
    fatigue_level: str | None
    points_earned: int
    exercises: list[SessionExerciseResponse]

    model_config = {"from_attributes": True}


class WorkoutSessionSummary(BaseModel):
    """Lightweight list item — no exercises nested."""

    id: str
    name: str
    status: str
    started_at: str | None
    completed_at: str | None
    duration_seconds: int | None
    total_volume_kg: float
    total_calories: float
    points_earned: int

    model_config = {"from_attributes": True}


class WorkoutHistoryResponse(BaseModel):
    items: list[WorkoutSessionSummary]
    total: int
    page: int
    page_size: int
