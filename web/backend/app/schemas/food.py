from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.models.nutrition import MealType

PositiveAmount = Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=8, allow_inf_nan=False)]
NutrientAmount = Annotated[Decimal, Field(ge=0, max_digits=18, decimal_places=8, allow_inf_nan=False)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
State = Literal["raw", "cooked", "packaged", "unspecified"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Search(Input):
    query: str = Field("", max_length=200)
    source: Literal["custom", "usda", "indb", "off"] | None = None
    category: str | None = Field(None, max_length=200)
    limit: int = Field(15, ge=1, le=50)
    offset: int = Field(0, ge=0, le=1000000)


class PortionLog(Input):
    food_id: str = Field(min_length=1, max_length=36)
    amount: PositiveAmount
    unit: str = Field("g", min_length=1, max_length=1000)
    meal_type: MealType = MealType.snack
    log_date: date | None = None


class CustomFood(Input):
    name: Name
    state: State = "unspecified"
    category: Name | None = None
    serving_g: PositiveAmount | None = None
    kcal: NutrientAmount
    protein_g: NutrientAmount
    carbs_g: NutrientAmount
    fat_g: NutrientAmount
    fiber_g: NutrientAmount | None = None
    sugar_g: NutrientAmount | None = None
    sodium_mg: NutrientAmount | None = None


class Ingredient(Input):
    food_id: str = Field(min_length=1, max_length=36)
    grams: PositiveAmount


class Recipe(Input):
    name: Name
    state: State = "cooked"
    yield_g: PositiveAmount
    servings: int = Field(gt=0, le=100000)
    ingredients: list[Ingredient] = Field(min_length=1, max_length=100)
