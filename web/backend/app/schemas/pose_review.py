from typing import Annotated, Literal

from pydantic import BaseModel, Field


class RepSummary(BaseModel):
    rep_number: int
    min_angle: float
    max_angle: float
    duration_ms: int | None = None
    faults: list[str] = []
    cant_check_reasons: list[str] = []
    status: Literal["GOOD", "FIX", "CANT_CHECK"]


class SetReviewRequest(BaseModel):
    exercise_key: str = Field(..., min_length=1, max_length=50)
    camera_angle: str = Field(default="", max_length=200)
    total_reps: int = Field(..., ge=1)
    good_reps: int = Field(..., ge=0)
    reps: Annotated[list[RepSummary], Field(max_length=50)] = Field(default_factory=list)
    image_frames: Annotated[list[str], Field(max_length=3)] = Field(default_factory=list)
    image_consent: bool = False


class SetReviewResponse(BaseModel):
    summary: str = Field(..., max_length=400)
    what_went_well: str = Field(..., max_length=300)
    top_fix: str = Field(..., max_length=300)
    next_set_goal: str = Field(..., max_length=200)
    confidence: Literal["high", "medium", "low"]
    engine: str  # "groq-vision" | "groq-text" | "openai" | "offline"
