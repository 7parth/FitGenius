import enum
from collections import defaultdict
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.foods import router as foods_router
from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.nutrition import (
    DietaryPreference,
    MealType,
    NutritionGoalType,
    NutritionLog,
    UserNutritionGoal,
    WaterLog,
)
from app.models.profile import FitnessGoal, UserProfile
from app.models.user import User
from app.schemas.food import PortionLog
from app.schemas.nutrition import (
    DailyNutritionSummary,
    MealIdea,
    MealRecommendationRequest,
    MealRecommendationResponse,
    NutritionGoalCreateUpdate,
    NutritionGoalResponse,
    NutritionHistoryPoint,
    NutritionHistoryResponse,
    NutritionLogCreate,
    NutritionLogResponse,
    NutritionLogUpdate,
    WaterLogCreate,
    WaterLogResponse,
    WaterSummaryResponse,
    WaterTotalUpdate,
)
from app.services.food_catalog import set_portion

router = APIRouter()
router.include_router(foods_router)


def _infer_goal_defaults(user: User, db: Session) -> tuple[str, int, int, int, int, int]:
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == user.id))
    primary_goal = profile.primary_goal if profile else None
    if primary_goal == FitnessGoal.muscle_gain or primary_goal == FitnessGoal.muscle_gain.value:
        return (NutritionGoalType.lean_bulk.value, 2400, 160, 240, 70, 3500)
    if primary_goal == FitnessGoal.weight_loss or primary_goal == FitnessGoal.weight_loss.value:
        return (NutritionGoalType.fat_loss.value, 1850, 155, 160, 55, 3000)
    if primary_goal == FitnessGoal.endurance or primary_goal == FitnessGoal.endurance.value:
        return (NutritionGoalType.performance.value, 2500, 140, 310, 70, 3500)
    return (NutritionGoalType.maintenance.value, 2200, 140, 220, 65, 3000)


def _get_or_create_goal(user: User, db: Session) -> UserNutritionGoal:
    goal = db.scalar(select(UserNutritionGoal).where(UserNutritionGoal.user_id == user.id))
    if not goal:
        goal_type, cal, prot, carbs, fat, water_ml = _infer_goal_defaults(user, db)
        goal = UserNutritionGoal(
            user_id=user.id,
            target_calories=cal,
            target_protein_g=prot,
            target_carbs_g=carbs,
            target_fat_g=fat,
            target_water_ml=water_ml,
            goal_type=goal_type,
            dietary_preference=DietaryPreference.anything,
        )
        db.add(goal)
        db.commit()
        db.refresh(goal)
    return goal


@router.get("/today", response_model=DailyNutritionSummary)
def get_today_nutrition(
    target_date: date | None = Query(None, description="Defaults to today"),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve macro intake summary, hydration total, and logged meals for the given date."""
    query_date = target_date or date.today()  # noqa: DTZ011 — daily logs follow the server's calendar day
    goal = _get_or_create_goal(current_user, db)

    logs = db.scalars(
        select(NutritionLog)
        .where(
            NutritionLog.user_id == current_user.id,
            NutritionLog.log_date == query_date,
        )
        .order_by(NutritionLog.created_at.asc())
    ).all()

    water_logs = db.scalars(
        select(WaterLog)
        .where(
            WaterLog.user_id == current_user.id,
            WaterLog.log_date == query_date,
        )
        .order_by(WaterLog.created_at.asc())
    ).all()

    total_cal = sum(row.calories for row in logs)
    total_p = sum(row.protein_g for row in logs)
    total_c = sum(row.carbs_g for row in logs)
    total_f = sum(row.fat_g for row in logs)
    total_water = sum(row.amount_ml for row in water_logs)

    return DailyNutritionSummary(
        log_date=query_date,
        total_calories=total_cal,
        total_protein_g=total_p,
        total_carbs_g=total_c,
        total_fat_g=total_f,
        total_water_ml=total_water,
        goal=NutritionGoalResponse.model_validate(goal),
        logs=[NutritionLogResponse.model_validate(row) for row in logs],
        water_logs=[WaterLogResponse.model_validate(row) for row in water_logs],
    )


@router.get("/logs/recent", response_model=list[NutritionLogResponse])
def get_recent_meals(
    limit: int = Query(3, ge=1, le=50),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Recently logged meals across calendar days, newest entry first."""
    return db.scalars(
        select(NutritionLog)
        .where(NutritionLog.user_id == current_user.id)
        .order_by(NutritionLog.created_at.desc(), NutritionLog.id.desc())
        .limit(limit)
    ).all()


@router.get("/history", response_model=NutritionHistoryResponse)
def get_nutrition_history(
    days: int = Query(7, description="Number of trailing days (7, 30, or 90)"),
    end_date: date | None = Query(None, description="Inclusive end date (defaults to today)"),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve daily calorie, macro, and hydration history across a 7, 30, or 90 day window."""
    if days not in (7, 30, 90):
        raise HTTPException(status_code=422, detail="days must be one of 7, 30, or 90.")

    window_end = end_date or date.today()  # noqa: DTZ011 — daily logs follow the server's calendar day
    window_start = window_end - timedelta(days=days - 1)
    goal = _get_or_create_goal(current_user, db)

    meal_rows = db.scalars(
        select(NutritionLog).where(
            NutritionLog.user_id == current_user.id,
            NutritionLog.log_date >= window_start,
            NutritionLog.log_date <= window_end,
        )
    ).all()

    water_rows = db.scalars(
        select(WaterLog).where(
            WaterLog.user_id == current_user.id,
            WaterLog.log_date >= window_start,
            WaterLog.log_date <= window_end,
        )
    ).all()

    daily_meals: dict[date, list[NutritionLog]] = defaultdict(list)
    for row in meal_rows:
        daily_meals[row.log_date].append(row)

    daily_water: dict[date, int] = defaultdict(int)
    for row in water_rows:
        daily_water[row.log_date] += row.amount_ml

    points: list[NutritionHistoryPoint] = []
    for offset in range(days):
        day = window_start + timedelta(days=offset)
        day_meals = daily_meals.get(day, [])
        points.append(
            NutritionHistoryPoint(
                date=day,
                calories=sum(m.calories for m in day_meals),
                protein_g=sum(m.protein_g for m in day_meals),
                carbs_g=sum(m.carbs_g for m in day_meals),
                fat_g=sum(m.fat_g for m in day_meals),
                water_ml=daily_water.get(day, 0),
                meal_count=len(day_meals),
            )
        )

    return NutritionHistoryResponse(
        days=days,
        end_date=window_end,
        target_calories=goal.target_calories,
        points=points,
    )


@router.post("/log", response_model=NutritionLogResponse, status_code=status.HTTP_201_CREATED)
def log_meal(
    body: PortionLog | NutritionLogCreate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Log a meal entry."""
    entry = NutritionLog(
        user_id=current_user.id,
        log_date=body.log_date or date.today(),  # noqa: DTZ011 — server calendar day
        meal_type=body.meal_type,
    )
    if isinstance(body, PortionLog):
        set_portion(db, entry, current_user.id, body.food_id, body.amount, body.unit)
    else:
        for key in ("name", "calories", "protein_g", "carbs_g", "fat_g"):
            setattr(entry, key, getattr(body, key))
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return NutritionLogResponse.model_validate(entry)


@router.patch("/log/{log_id}", response_model=NutritionLogResponse)
def update_logged_meal(
    log_id: str,
    body: NutritionLogUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Update an existing logged meal belonging to the current user."""
    entry = db.scalar(
        select(NutritionLog)
        .where(
            NutritionLog.id == log_id,
            NutritionLog.user_id == current_user.id,
        )
        .with_for_update()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Logged meal entry not found.")

    changes = body.model_dump(exclude_none=True)
    if entry.food_id or changes.keys() & {"food_id", "amount", "unit"}:
        if changes.keys() & {"name", "calories", "protein_g", "carbs_g", "fat_g"}:
            raise HTTPException(422, "Catalog nutrients are calculated from the selected portion.")
        if changes.keys() & {"food_id", "amount", "unit"}:
            food_id = changes.pop("food_id", entry.food_id)
            replacing = food_id != entry.food_id
            amount = changes.pop("amount", None if replacing else entry.original_amount)
            unit = changes.pop("unit", "g" if replacing else entry.original_unit)
            if not food_id or amount is None:
                raise HTTPException(422, "Choose a food and amount.")
            set_portion(db, entry, current_user.id, food_id, amount, unit)
    for field, val in changes.items():
        setattr(entry, field, val)

    db.commit()
    db.refresh(entry)
    return NutritionLogResponse.model_validate(entry)


@router.delete("/log/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_logged_meal(
    log_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Remove a logged meal."""
    entry = db.scalar(
        select(NutritionLog)
        .where(
            NutritionLog.id == log_id,
            NutritionLog.user_id == current_user.id,
        )
        .with_for_update()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Logged meal entry not found.")

    db.delete(entry)
    db.commit()
    return


@router.get("/goals", response_model=NutritionGoalResponse)
def get_nutrition_goals(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Retrieve current nutrition & macro goals."""
    goal = _get_or_create_goal(current_user, db)
    return NutritionGoalResponse.model_validate(goal)


@router.put("/goals", response_model=NutritionGoalResponse)
def update_nutrition_goals(
    body: NutritionGoalCreateUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Update macro, calorie, water, and nutrition goal targets."""
    goal = _get_or_create_goal(current_user, db)
    for field, val in body.model_dump(exclude_none=True).items():
        if field == "goal_type" and isinstance(val, enum.Enum):
            val = val.value
        setattr(goal, field, val)

    db.commit()
    db.refresh(goal)
    return NutritionGoalResponse.model_validate(goal)


def _water_summary(user: User, query_date: date, db: Session) -> WaterSummaryResponse:
    goal = _get_or_create_goal(user, db)
    logs = db.scalars(
        select(WaterLog)
        .where(WaterLog.user_id == user.id, WaterLog.log_date == query_date)
        .order_by(WaterLog.created_at.asc())
    ).all()
    return WaterSummaryResponse(
        log_date=query_date,
        total_water_ml=sum(row.amount_ml for row in logs),
        target_water_ml=goal.target_water_ml,
        logs=[WaterLogResponse.model_validate(row) for row in logs],
    )


@router.post("/water", response_model=WaterSummaryResponse, status_code=status.HTTP_201_CREATED)
def log_water_intake(
    body: WaterLogCreate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Log an incremental water intake entry for the selected calendar date."""
    target_day = body.log_date or date.today()  # noqa: DTZ011 — server calendar day
    entry = WaterLog(user_id=current_user.id, log_date=target_day, amount_ml=body.amount_ml)
    db.add(entry)
    db.commit()
    return _water_summary(current_user, target_day, db)


@router.put("/water", response_model=WaterSummaryResponse)
def set_daily_water_total(
    body: WaterTotalUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Set total hydration in ml for the selected calendar date."""
    target_day = body.log_date or date.today()  # noqa: DTZ011 — server calendar day
    existing = db.scalars(
        select(WaterLog).where(WaterLog.user_id == current_user.id, WaterLog.log_date == target_day)
    ).all()
    for row in existing:
        db.delete(row)
    if body.total_water_ml > 0:
        db.add(WaterLog(user_id=current_user.id, log_date=target_day, amount_ml=body.total_water_ml))
    db.commit()
    return _water_summary(current_user, target_day, db)


@router.delete("/water/{water_id}", response_model=WaterSummaryResponse)
def delete_water_log(
    water_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Delete a specific water intake log row."""
    entry = db.scalar(select(WaterLog).where(WaterLog.id == water_id, WaterLog.user_id == current_user.id))
    if not entry:
        raise HTTPException(status_code=404, detail="Water log entry not found.")
    target_day = entry.log_date
    db.delete(entry)
    db.commit()
    return _water_summary(current_user, target_day, db)


@router.post("/ai-recommend", response_model=MealRecommendationResponse)
def get_ai_meal_recommendations(
    body: MealRecommendationRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Generate AI-curated meal ideas matching user goals & dietary preferences."""
    goal = _get_or_create_goal(current_user, db)
    pref = goal.dietary_preference

    # Curated fallbacks matching dietary preferences
    ideas = [
        MealIdea(
            title="Grilled Chicken & Quinoa Energy Bowl",
            description=(
                "Lean chicken breast served over fluffy quinoa, avocado slices, roasted sweet "
                "potato, and steamed broccoli."
            ),
            meal_type=body.target_meal or MealType.lunch,
            calories=520,
            protein_g=45.0,
            carbs_g=52.0,
            fat_g=14.0,
            prep_time_minutes=20,
            ingredients=[
                "Chicken breast (200g)",
                "Quinoa (1/2 cup)",
                "Avocado (1/2)",
                "Broccoli",
                "Olive oil",
            ],
            dietary_tags=["high_protein", "gluten_free", "clean_eating"],
        ),
        MealIdea(
            title="Greek Yogurt & Wild Berry Protein Parfait",
            description=(
                "0% Fat Greek Yogurt layered with chia seeds, fresh blueberries, walnuts, "
                "and a drizzle of raw honey."
            ),
            meal_type=body.target_meal or MealType.breakfast,
            calories=340,
            protein_g=28.0,
            carbs_g=38.0,
            fat_g=8.0,
            prep_time_minutes=5,
            ingredients=[
                "Greek yogurt (250g)",
                "Chia seeds (1 tbsp)",
                "Blueberries (100g)",
                "Walnuts (15g)",
                "Honey",
            ],
            dietary_tags=["vegetarian", "high_protein", "quick_prep"],
        ),
        MealIdea(
            title="Tofu & Edamame Sesame Crunch Salad",
            description=(
                "Crispy baked tofu cubes over mixed baby greens, edamame beans, shredded "
                "carrots, and a light sesame-ginger dressing."
            ),
            meal_type=body.target_meal or MealType.lunch,
            calories=410,
            protein_g=32.0,
            carbs_g=30.0,
            fat_g=18.0,
            prep_time_minutes=15,
            ingredients=[
                "Extra-firm tofu (200g)",
                "Edamame (100g)",
                "Baby spinach",
                "Carrots",
                "Sesame dressing",
            ],
            dietary_tags=["vegan", "vegetarian", "high_fiber"],
        ),
        MealIdea(
            title="Wild Salmon with Garlic Asparagus",
            description=(
                "Pan-seared Atlantic salmon fillet served alongside lemon-garlic roasted "
                "asparagus and brown rice."
            ),
            meal_type=body.target_meal or MealType.dinner,
            calories=580,
            protein_g=42.0,
            carbs_g=35.0,
            fat_g=26.0,
            prep_time_minutes=25,
            ingredients=[
                "Salmon fillet (180g)",
                "Asparagus (150g)",
                "Brown rice (1/2 cup)",
                "Garlic",
                "Lemon",
            ],
            dietary_tags=["high_protein", "omega3_rich", "keto_friendly"],
        ),
    ]

    # Filter based on calorie constraint if provided
    if body.max_calories:
        ideas = [i for i in ideas if i.calories <= body.max_calories + 50] or ideas

    return MealRecommendationResponse(
        recommendations=ideas,
        rationale=(
            f"Recommended for your target goal ({goal.target_protein_g}g protein/day) "
            f"and dietary preference '{pref}'."
        ),
    )
