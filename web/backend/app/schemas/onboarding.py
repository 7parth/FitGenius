from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ShortText = Annotated[str, Field(max_length=240)]
Goal = Literal["muscle_gain", "weight_loss", "strength", "endurance", "general", "maintenance", "flexibility"]


class Chapter(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Discover(Chapter):
    age: int = Field(ge=13, le=120)
    height_cm: float = Field(ge=50, le=300)
    weight_kg: float = Field(ge=20, le=500)
    gender: ShortText = ""
    body_fat: float | None = Field(None, ge=0, le=100)


class Mission(Chapter):
    goal: Goal
    secondary: Goal | None = None


class Training(Chapter):
    fitness_level: Literal["beginner", "intermediate", "advanced"]
    days: list[Literal["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]] = Field(min_length=1, max_length=7)
    minutes: int = Field(ge=10, le=180)
    split: Literal["Full body", "Upper / lower", "Push / pull / legs", "Flexible"]

    @field_validator("days")
    @classmethod
    def unique_days(cls, days):
        if len(days) != len(set(days)):
            raise ValueError("Select distinct days")
        return days


class Environment(Chapter):
    location: Literal["gym", "home", "both", "outdoor", "any"]
    equipment: list[ShortText] = Field(default_factory=list, max_length=30)
    exercise_types: list[ShortText] = Field(default_factory=list, max_length=20)
    limitations: ShortText = ""
    has_visual_impairment: bool = False
    has_hearing_impairment: bool = False
    has_mobility_limitation: bool = False
    high_contrast_mode: bool = False
    reduced_motion: bool = False
    font_size_preference: Literal["sm", "md", "lg", "xl"] = "md"


class Fuel(Chapter):
    diet: Literal[
        "anything", "vegetarian", "vegan", "non_vegetarian", "other", "keto", "paleo", "high_protein"
    ]
    allergies: ShortText = ""
    restrictions: ShortText = ""
    meals: int | None = Field(None, ge=1, le=12)
    objective: Literal["maintenance", "performance", "fat_loss", "lean_bulk", "recomp"] = "maintenance"
