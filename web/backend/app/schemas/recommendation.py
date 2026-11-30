from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class GenerateRecommendationRequest(BaseModel):
    context_override: dict[str, Any] | None = None  # optional hints (e.g. target_muscle)
    primary_goal: Literal["weight_loss", "muscle_gain", "endurance", "flexibility", "general"] | None = None
    fitness_level: Literal["beginner", "intermediate", "advanced"] | None = None
    available_equipment: list[str] | None = None
    target_duration_minutes: int | None = Field(None, ge=10, le=180)
    target_muscles: list[str] = Field(default_factory=list, max_length=12)


class RecommendationFeedbackRequest(BaseModel):
    recommendation_id: str
    is_accepted: bool
    rating: str | None = None  # FeedbackRating enum value
    notes: str | None = None


class RecommendationResponse(BaseModel):
    id: str
    stage: str
    payload: dict[str, Any]
    confidence_score: float
    is_accepted: bool | None
    feedback_rating: str | None
    fatigue_snapshot: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class RecommendationHistoryResponse(BaseModel):
    items: list[RecommendationResponse]
    total: int
    page: int
    page_size: int
