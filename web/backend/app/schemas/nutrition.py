from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.nutrition import DietaryPreference, MealType, NutritionGoalType
from app.schemas.food import PositiveAmount


class NutritionGoalCreateUpdate(BaseModel):
    target_calories: int | None = Field(None, ge=800, le=10000)
    target_protein_g: int | None = Field(None, ge=0, le=500)
    target_carbs_g: int | None = Field(None, ge=0, le=1000)
    target_fat_g: int | None = Field(None, ge=0, le=300)
    target_water_ml: int | None = Field(None, ge=500, le=10000)
    goal_type: NutritionGoalType | None = None
    dietary_preference: DietaryPreference | None = None


class NutritionGoalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    target_calories: int
    target_protein_g: int
    target_carbs_g: int
    target_fat_g: int
    target_water_ml: int = 3000
    goal_type: NutritionGoalType = NutritionGoalType.maintenance
    dietary_preference: DietaryPreference


class NutritionLogCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    name: str = Field(..., min_length=2, max_length=200)
    meal_type: MealType = MealType.snack
    calories: float = Field(..., ge=0, le=5000)
    protein_g: float = Field(0.0, ge=0.0)
    carbs_g: float = Field(0.0, ge=0.0)
    fat_g: float = Field(0.0, ge=0.0)
    log_date: date | None = None


class NutritionLogUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    food_id: str | None = Field(None, max_length=36)
    amount: PositiveAmount | None = None
    unit: str | None = Field(None, min_length=1, max_length=1000)
    name: str | None = Field(None, min_length=2, max_length=200)
    meal_type: MealType | None = None
    calories: float | None = Field(None, ge=0, le=5000)
    protein_g: float | None = Field(None, ge=0.0)
    carbs_g: float | None = Field(None, ge=0.0)
    fat_g: float | None = Field(None, ge=0.0)
    log_date: date | None = None


class NutritionLogResponse(BaseModel):
    food_id: str | None = None
    original_unit: str | None = None
    original_amount: float | None = None
    grams: float | None = None
    food_snapshot: dict | None = None
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    log_date: date
    meal_type: MealType
    name: str
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    created_at: datetime


class WaterLogCreate(BaseModel):
    amount_ml: int = Field(..., ge=50, le=5000)
    log_date: date | None = None


class WaterTotalUpdate(BaseModel):
    total_water_ml: int = Field(..., ge=0, le=15000)
    log_date: date | None = None


class WaterLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    log_date: date
    amount_ml: int
    created_at: datetime


class WaterSummaryResponse(BaseModel):
    log_date: date
    total_water_ml: int
    target_water_ml: int
    logs: list[WaterLogResponse] = Field(default_factory=list)


class DailyNutritionSummary(BaseModel):
    log_date: date
    total_calories: float
    total_protein_g: float
    total_carbs_g: float
    total_fat_g: float
    total_water_ml: int = 0
    goal: NutritionGoalResponse
    logs: list[NutritionLogResponse]
    water_logs: list[WaterLogResponse] = Field(default_factory=list)


class NutritionHistoryPoint(BaseModel):
    date: date
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    water_ml: int
    meal_count: int


class NutritionHistoryResponse(BaseModel):
    days: int
    end_date: date
    target_calories: int
    points: list[NutritionHistoryPoint]


class MealRecommendationRequest(BaseModel):
    target_meal: MealType | None = MealType.lunch
    max_calories: int | None = Field(600, ge=100, le=2000)
    target_date: date | None = None
    cravings: str | None = Field(None, max_length=200)


class MealIdea(BaseModel):
    title: str
    description: str
    meal_type: MealType
    calories: int
    protein_g: float
    carbs_g: float
    fat_g: float
    prep_time_minutes: int
    ingredients: list[str]
    dietary_tags: list[str]


class MealRecommendationResponse(BaseModel):
    recommendations: list[MealIdea]
    rationale: str
    engine: str = "fallback"
    model: str | None = None
