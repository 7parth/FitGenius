from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.food import Food
from app.models.nutrition import NutritionLog
from app.services.food_nutrients import NUTRIENTS, decimal_strings, scale

ATTRIBUTION = {
    "usda": "USDA Agricultural Research Service, FoodData Central (CC0 1.0)",
    "custom": "Private user entry",
    "indb": "Indian Nutrient Databank",
    "off": "Open Food Facts contributors (ODbL)",
}


def visible_foods(user_id: str):
    return select(Food).where(or_(Food.created_by_user_id.is_(None), Food.created_by_user_id == user_id))


def get_food(db: Session, user_id: str, food_id: str):
    food = db.scalar(visible_foods(user_id).where(Food.id == food_id).options(joinedload(Food.units)))
    if food is None:
        raise HTTPException(404, "Food not found.")
    return food


def food_summary(food):
    return {
        "id": food.id,
        "name": food.name,
        "source": food.source,
        "state": food.state,
        "category": food.category,
        "is_recipe": food.is_recipe,
    }


def food_detail(food):
    per_100g = {key: getattr(food, key) for key in NUTRIENTS}
    units = {"g": "1"}
    units.update({unit.unit_name: str(unit.grams_per_unit) for unit in food.units})
    return {
        **food_summary(food),
        "source_id": food.source_id,
        "release": food.release,
        "attribution": ATTRIBUTION[food.source],
        "per_100g": decimal_strings(per_100g),
        "micronutrients": food.micronutrients,
        "units": units,
    }


def set_portion(db, entry: NutritionLog, user_id, food_id, amount, unit):
    if food_id != entry.food_id or not entry.food_snapshot:
        food = get_food(db, user_id, food_id)
        snapshot = food_detail(food)
        snapshot["basis"] = food.entered_basis or {
            "grams": "100",
            "nutrients": {**snapshot["per_100g"], **snapshot["micronutrients"]},
        }
    else:
        snapshot = dict(entry.food_snapshot)
    if unit not in snapshot["units"]:
        raise HTTPException(422, "Choose a listed unit for this food.")
    grams = amount * Decimal(snapshot["units"][unit])
    basis = snapshot["basis"]
    if unit == "serving" and "servings" in basis:
        totals = scale(basis["nutrients"], amount, Decimal(basis["servings"]))
    else:
        totals = scale(basis["nutrients"], grams, Decimal(basis["grams"]))
    entry.food_id = food_id
    entry.name = snapshot["name"]
    entry.grams = grams
    entry.original_amount = amount
    entry.original_unit = unit
    entry.food_snapshot = {**snapshot, "totals": decimal_strings(totals)}
    entry.calories = totals["kcal"]
    entry.protein_g = totals["protein_g"]
    entry.carbs_g = totals["carbs_g"]
    entry.fat_g = totals["fat_g"]
