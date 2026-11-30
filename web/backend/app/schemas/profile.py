from pydantic import BaseModel, Field


class BasicProfileUpdate(BaseModel):
    age: int | None = Field(None, ge=13, le=120)
    gender: str | None = None
    height_cm: float | None = Field(None, ge=50, le=300)
    weight_kg: float | None = Field(None, ge=20, le=500)


class FitnessProfileUpdate(BaseModel):
    fitness_level: str | None = None
    primary_goal: str | None = None
    workout_frequency_per_week: int | None = Field(None, ge=1, le=7)
    preferred_duration_minutes: int | None = Field(None, ge=10, le=180)
    preferred_exercise_types: list[str] | None = None
    available_equipment: list[str] | None = None
    training_location: str | None = None


class AccessibilityProfileUpdate(BaseModel):
    has_visual_impairment: bool | None = None
    has_hearing_impairment: bool | None = None
    has_mobility_limitation: bool | None = None
    mobility_notes: str | None = None
    preferred_interaction_mode: str | None = None
    font_size_preference: str | None = None
    high_contrast_mode: bool | None = None
    reduced_motion: bool | None = None
    captions_enabled: bool | None = None
    simplified_ui: bool | None = None
    exercise_restrictions: list[str] | None = None
    exercises_to_avoid: list[str] | None = None


class OnboardingCompleteRequest(BaseModel):
    """Sent at step 5 of onboarding wizard to commit the full profile."""

    basic: BasicProfileUpdate
    fitness: FitnessProfileUpdate
    accessibility: AccessibilityProfileUpdate


class AccountDeletionRequest(BaseModel):
    """Confirms a destructive, irreversible account deletion."""

    password: str = Field(min_length=1, max_length=256)
    confirm: bool = False


class UserProfileResponse(BaseModel):
    user_id: str
    age: int | None
    gender: str | None
    height_cm: float | None
    weight_kg: float | None
    fitness_level: str
    primary_goal: str
    workout_frequency_per_week: int
    preferred_duration_minutes: int
    preferred_exercise_types: list[str]
    available_equipment: list[str]
    training_location: str
    onboarding_completed: bool
    onboarding_last_step: int

    model_config = {"from_attributes": True}


class AccessibilityProfileResponse(BaseModel):
    user_id: str
    has_visual_impairment: bool
    has_hearing_impairment: bool
    has_mobility_limitation: bool
    mobility_notes: str | None
    preferred_interaction_mode: str
    font_size_preference: str
    high_contrast_mode: bool
    reduced_motion: bool
    captions_enabled: bool
    simplified_ui: bool
    exercise_restrictions: list[str]
    exercises_to_avoid: list[str]

    model_config = {"from_attributes": True}
