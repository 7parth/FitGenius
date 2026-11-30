from pydantic import BaseModel, Field


class ExerciseBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    slug: str = Field(..., min_length=2, max_length=200)
    description: str | None = None
    category: str
    difficulty: str
    primary_muscles: list[str] = []
    secondary_muscles: list[str] = []
    equipment_required: list[str] = []
    is_bodyweight: bool = False
    instructions: list[str] = []
    tips: list[str] = []
    video_url: str | None = None
    thumbnail_url: str | None = None
    default_sets: int = 3
    default_reps: int | None = None
    default_duration_seconds: int | None = None
    rest_seconds: int = 60
    calories_per_minute: float | None = None
    accessibility_categories: list[str] = []
    contraindications: list[str] = []
    alternative_exercise_ids: list[str] = []
    supports_pose_analysis: bool = False
    pose_model_key: str | None = None


class ExerciseCreate(ExerciseBase):
    pass


class ExerciseUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    category: str | None = None
    difficulty: str | None = None
    primary_muscles: list[str] | None = None
    secondary_muscles: list[str] | None = None
    equipment_required: list[str] | None = None
    is_bodyweight: bool | None = None
    instructions: list[str] | None = None
    tips: list[str] | None = None
    video_url: str | None = None
    thumbnail_url: str | None = None
    default_sets: int | None = None
    default_reps: int | None = None
    default_duration_seconds: int | None = None
    rest_seconds: int | None = None
    calories_per_minute: float | None = None
    accessibility_categories: list[str] | None = None
    contraindications: list[str] | None = None
    alternative_exercise_ids: list[str] | None = None
    supports_pose_analysis: bool | None = None
    pose_model_key: str | None = None
    is_active: bool | None = None


class ExerciseResponse(ExerciseBase):
    id: str
    is_active: bool

    model_config = {"from_attributes": True}


class ExerciseListResponse(BaseModel):
    items: list[ExerciseResponse]
    total: int
    page: int
    page_size: int
    pages: int
