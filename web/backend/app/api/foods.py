from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.food import Food, FoodRecipe, FoodRecipeIngredient, FoodUnit
from app.models.nutrition import NutritionLog
from app.models.user import User
from app.schemas.food import CustomFood, Recipe, Search
from app.services.food_catalog import food_detail, food_summary, get_food, visible_foods
from app.services.food_nutrients import NUTRIENTS, decimal_strings, normalize_name, scale

router = APIRouter(prefix="/foods")


@router.post("/search")
def search(body: Search, user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    terms = normalize_name(body.query)
    usage = (
        select(
            NutritionLog.food_id, func.count().label("uses"), func.max(NutritionLog.log_date).label("recent")
        )
        .where(NutritionLog.user_id == user.id, NutritionLog.food_id.is_not(None))
        .group_by(NutritionLog.food_id)
        .subquery()
    )
    stmt = visible_foods(user.id).outerjoin(usage, usage.c.food_id == Food.id)
    tokens = terms.split()
    for term in tokens:
        stmt = stmt.where(
            or_(
                Food.name_normalized.contains(term, autoescape=True),
                Food.search_aliases.contains(term, autoescape=True),
                Food.state == term,
            )
        )
    if body.source:
        stmt = stmt.where(Food.source == body.source)
    if body.category:
        stmt = stmt.where(Food.category == body.category)

    if tokens:
        exact_rank = case((Food.name_normalized == terms, 0), else_=1)
        padded_name = " " + Food.name_normalized + " "
        all_words_in_name = and_(*(padded_name.contains(f" {t} ", autoescape=True) for t in tokens))
        all_in_name = and_(*(Food.name_normalized.contains(t, autoescape=True) for t in tokens))
        word_match_rank = case((all_words_in_name, 0), (all_in_name, 1), else_=2)
        prefix_rank = case((Food.name_normalized.startswith(terms), 0), else_=1)
        stmt = stmt.order_by(
            exact_rank,
            usage.c.recent.desc().nullslast(),
            usage.c.uses.desc().nullslast(),
            word_match_rank,
            Food.search_rank.asc(),
            prefix_rank,
            Food.name_normalized,
            Food.id,
        )
    else:
        stmt = stmt.order_by(
            usage.c.recent.desc().nullslast(),
            usage.c.uses.desc().nullslast(),
            Food.search_rank.asc(),
            Food.name_normalized,
            Food.id,
        )
    foods = db.scalars(stmt.offset(body.offset).limit(body.limit + 1)).all()
    return {
        "items": [food_summary(food) for food in foods[: body.limit]],
        "has_more": len(foods) > body.limit,
    }


@router.get("/{food_id}")
def detail(food_id: str, user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    return food_detail(get_food(db, user.id, food_id))


def private_food(user_id, name, state, values):
    return Food(
        source="custom",
        source_id=str(uuid4()),
        created_by_user_id=user_id,
        name=name,
        name_normalized=normalize_name(name),
        state=state,
        micronutrients=decimal_strings({k: v for k, v in values.items() if k not in NUTRIENTS}),
        **{key: values.get(key) for key in NUTRIENTS},
    )


@router.post("", status_code=201)
def create_food(
    body: CustomFood, user: User = Depends(get_current_active_user), db: Session = Depends(get_db)
):
    weight = body.serving_g or Decimal(100)
    entered = {key: getattr(body, key) for key in NUTRIENTS}
    values = scale(entered, Decimal(100), weight)
    if (
        any(v > 100 for k, v in values.items() if k.endswith("_g"))
        or values["kcal"] > 1000
        or values.get("sodium_mg", 0) > 100000
    ):
        raise HTTPException(422, "Check the nutrients against the weight entered.")
    food = private_food(user.id, body.name, body.state, values)
    food.category = body.category
    food.entered_basis = {"grams": str(weight), "nutrients": decimal_strings(entered)}
    if body.serving_g:
        food.units = [FoodUnit(unit_name="serving", grams_per_unit=weight)]
    db.add(food)
    db.commit()
    return food_detail(food)


@router.post("/recipes", status_code=201)
def create_recipe(body: Recipe, user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    weights = {}
    for item in body.ingredients:
        weights[item.food_id] = weights.get(item.food_id, Decimal(0)) + item.grams
    ingredients = db.scalars(visible_foods(user.id).where(Food.id.in_(weights))).all()
    if len(ingredients) != len(weights):
        raise HTTPException(404, "Ingredient not found.")
    portions = []
    for item in ingredients:
        basis = item.entered_basis or {
            "grams": "100",
            "nutrients": {**{key: getattr(item, key) for key in NUTRIENTS}, **item.micronutrients},
        }
        portions.append(scale(basis["nutrients"], weights[item.id], Decimal(basis["grams"])))
    # A missing nutrient in any ingredient makes the recipe total unknown.
    shared = set.intersection(*(set(portion) for portion in portions))
    totals = {key: sum(portion[key] for portion in portions) for key in shared}
    food = private_food(user.id, body.name, body.state, scale(totals, Decimal(100), body.yield_g))
    food.entered_basis = {
        "grams": str(body.yield_g),
        "servings": body.servings,
        "nutrients": decimal_strings(totals),
    }
    food.is_recipe = True
    food.category = "Recipe"
    food.units = [FoodUnit(unit_name="serving", grams_per_unit=body.yield_g / body.servings)]
    db.add(food)
    db.flush()
    db.add(FoodRecipe(food_id=food.id, yield_g=body.yield_g, servings=body.servings))
    db.flush()
    db.add_all(FoodRecipeIngredient(recipe_id=food.id, food_id=fid, grams=g) for fid, g in weights.items())
    db.commit()
    return food_detail(food)
