import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.core.security import verify_password
from app.models.audit import AuditAction, AuditLog
from app.models.onboarding import OnboardingJourney
from app.models.profile import AccessibilityProfile, UserProfile
from app.models.user import User
from app.schemas.profile import (
    AccessibilityProfileResponse,
    AccessibilityProfileUpdate,
    AccountDeletionRequest,
    BasicProfileUpdate,
    FitnessProfileUpdate,
    OnboardingCompleteRequest,
    UserProfileResponse,
)

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)
logger = logging.getLogger("fitgenius")


def _get_or_create_profile(user: User, db: Session) -> UserProfile:
    if not user.profile:
        profile = UserProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(user)
    return user.profile


def _get_or_create_accessibility(user: User, db: Session) -> AccessibilityProfile:
    if not user.accessibility_profile:
        ap = AccessibilityProfile(user_id=user.id)
        db.add(ap)
        db.commit()
        db.refresh(user)
    return user.accessibility_profile


@router.get("/me", response_model=UserProfileResponse)
async def get_my_profile(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(current_user, db)
    return profile


@router.put("/basic", response_model=UserProfileResponse)
async def update_basic_profile(
    body: BasicProfileUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(current_user, db)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


@router.put("/fitness", response_model=UserProfileResponse)
async def update_fitness_profile(
    body: FitnessProfileUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(current_user, db)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/accessibility", response_model=AccessibilityProfileResponse)
async def get_accessibility_profile(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    ap = _get_or_create_accessibility(current_user, db)
    return ap


@router.put("/accessibility", response_model=AccessibilityProfileResponse)
async def update_accessibility_profile(
    body: AccessibilityProfileUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    ap = _get_or_create_accessibility(current_user, db)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(ap, field, value)
    db.commit()
    db.refresh(ap)
    return ap


@router.post("/onboarding/complete", response_model=UserProfileResponse)
async def complete_onboarding(
    body: OnboardingCompleteRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(current_user, db)
    if profile.onboarding_completed:
        return profile
    if db.get(OnboardingJourney, current_user.id):
        raise HTTPException(409, "Complete the saved onboarding journey first.")
    ap = _get_or_create_accessibility(current_user, db)

    for field, value in body.basic.model_dump(exclude_none=True).items():
        setattr(profile, field, value)
    for field, value in body.fitness.model_dump(exclude_none=True).items():
        setattr(profile, field, value)
    for field, value in body.accessibility.model_dump(exclude_none=True).items():
        setattr(ap, field, value)

    profile.onboarding_completed = True
    profile.onboarding_last_step = 5

    log = AuditLog(
        actor_id=current_user.id,
        target_id=current_user.id,
        action=AuditAction.onboarding_completed,
        resource_type="user",
    )
    db.add(log)
    db.commit()
    db.refresh(profile)
    return profile


@router.put("/onboarding/step", response_model=UserProfileResponse)
async def update_onboarding_step(
    step: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    if step < 0 or step > 5:
        raise HTTPException(status_code=400, detail="Step must be 0–5")
    profile = _get_or_create_profile(current_user, db)
    profile.onboarding_last_step = step
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/export")
async def export_user_data(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Export all personal user data in accordance with GDPR privacy compliance."""
    from fastapi.encoders import jsonable_encoder
    from fastapi.responses import JSONResponse
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload

    from app.models.conversation import AIConversation
    from app.models.food import Food, FoodRecipe, FoodRecipeIngredient
    from app.models.gamification import UserAchievement
    from app.models.notification import Notification
    from app.models.nutrition import NutritionLog, UserNutritionGoal
    from app.models.wearable import WearableData
    from app.models.workout import WorkoutSession
    from app.services.food_catalog import food_detail

    profile = _get_or_create_profile(current_user, db)
    accessibility = _get_or_create_accessibility(current_user, db)

    # Gather workout history
    workout_sessions = db.scalars(
        select(WorkoutSession).where(WorkoutSession.user_id == current_user.id)
    ).all()

    # Wearable entries
    wearable_records = db.scalars(select(WearableData).where(WearableData.user_id == current_user.id)).all()

    # Achievements
    user_achievements = db.scalars(
        select(UserAchievement).where(UserAchievement.user_id == current_user.id)
    ).all()

    # Nutrition goal and meal log
    nutrition_goal = db.scalar(select(UserNutritionGoal).where(UserNutritionGoal.user_id == current_user.id))
    nutrition_logs = db.scalars(
        select(NutritionLog).where(NutritionLog.user_id == current_user.id).order_by(NutritionLog.log_date)
    ).all()

    private_foods = db.scalars(
        select(Food).where(Food.created_by_user_id == current_user.id).options(selectinload(Food.units))
    ).all()
    owned_ids = select(Food.id).where(Food.created_by_user_id == current_user.id)
    recipes = db.scalars(select(FoodRecipe).where(FoodRecipe.food_id.in_(owned_ids))).all()
    recipe_exports = {
        r.food_id: {"yield_g": r.yield_g, "servings": r.servings, "ingredients": []} for r in recipes
    }
    ingredients = db.scalars(
        select(FoodRecipeIngredient).where(FoodRecipeIngredient.recipe_id.in_(owned_ids))
    )
    for ingredient in ingredients:
        recipe_exports[ingredient.recipe_id]["ingredients"].append(
            {"food_id": ingredient.food_id, "grams": ingredient.grams}
        )

    # Coach conversations and notifications are personal data too
    conversations = db.scalars(select(AIConversation).where(AIConversation.user_id == current_user.id)).all()
    notifications = db.scalars(select(Notification).where(Notification.user_id == current_user.id)).all()

    def _enum_value(value):
        return getattr(value, "value", value)

    journey = db.get(OnboardingJourney, current_user.id)
    data = {
        "onboarding_journey": {"version": journey.version, "answers": journey.answers} if journey else None,
        "export_metadata": {
            "app": "FitGenius",
            "exported_at": str(current_user.updated_at or current_user.created_at),
            "user_id": current_user.id,
        },
        "user_account": {
            "display_name": current_user.display_name,
            "email": current_user.email,
            "role": current_user.role,
            "is_active": current_user.is_active,
            "is_verified": current_user.is_verified,
            "created_at": str(current_user.created_at),
        },
        "profile": {
            "age": profile.age,
            "gender": profile.gender,
            "height_cm": profile.height_cm,
            "weight_kg": profile.weight_kg,
            "primary_goal": profile.primary_goal,
            "fitness_level": profile.fitness_level,
            "workout_frequency_per_week": profile.workout_frequency_per_week,
            "preferred_duration_minutes": profile.preferred_duration_minutes,
            "available_equipment": profile.available_equipment,
            "training_location": profile.training_location,
            "onboarding_completed": profile.onboarding_completed,
        },
        "accessibility_settings": {
            "high_contrast_mode": accessibility.high_contrast_mode,
            "font_size_preference": accessibility.font_size_preference,
            "reduced_motion": accessibility.reduced_motion,
            "captions_enabled": accessibility.captions_enabled,
            "simplified_ui": accessibility.simplified_ui,
            "has_visual_impairment": accessibility.has_visual_impairment,
            "has_hearing_impairment": accessibility.has_hearing_impairment,
            "has_mobility_limitation": accessibility.has_mobility_limitation,
        },
        "workout_history": [
            {
                "id": w.id,
                "status": w.status,
                "duration_seconds": w.duration_seconds,
                "total_calories": w.total_calories,
                "started_at": str(w.started_at) if w.started_at else None,
                "completed_at": str(w.completed_at) if w.completed_at else None,
            }
            for w in workout_sessions
        ],
        "nutrition_goal": (
            {
                "target_calories": nutrition_goal.target_calories,
                "target_protein_g": nutrition_goal.target_protein_g,
                "target_carbs_g": nutrition_goal.target_carbs_g,
                "target_fat_g": nutrition_goal.target_fat_g,
                "dietary_preference": _enum_value(nutrition_goal.dietary_preference),
            }
            if nutrition_goal
            else None
        ),
        "custom_foods": [
            {**food_detail(f), "entered_basis": f.entered_basis, "recipe": recipe_exports.get(f.id)}
            for f in private_foods
        ],
        "nutrition_logs": [
            {
                "id": log.id,
                "log_date": str(log.log_date),
                "meal_type": _enum_value(log.meal_type),
                "name": log.name,
                "food_id": log.food_id,
                "grams": log.grams,
                "original_amount": log.original_amount,
                "original_unit": log.original_unit,
                "food_snapshot": log.food_snapshot,
                "calories": log.calories,
                "protein_g": log.protein_g,
                "carbs_g": log.carbs_g,
                "fat_g": log.fat_g,
                "created_at": str(log.created_at) if log.created_at else None,
            }
            for log in nutrition_logs
        ],
        "coach_conversations": [
            {
                "id": conv.id,
                "title": conv.title,
                "message_count": conv.message_count,
                "created_at": str(conv.created_at) if conv.created_at else None,
                "last_message_at": conv.last_message_at,
                "messages": conv.messages,
            }
            for conv in conversations
        ],
        "notifications": [
            {
                "id": item.id,
                "notification_type": _enum_value(item.notification_type),
                "title": item.title,
                "body": item.body,
                "is_read": item.is_read,
                "created_at": str(item.created_at) if item.created_at else None,
            }
            for item in notifications
        ],
        "wearable_records_count": len(wearable_records),
        "achievements_unlocked": len(user_achievements),
    }

    return JSONResponse(
        content=jsonable_encoder(data),
        headers={"Content-Disposition": 'attachment; filename="fitgenius_user_data.json"'},
    )


# ── Account deletion (data retention) ─────────────────────────────────────────


def _purge_user_records(user_id: str, db: Session) -> dict[str, int]:
    """Delete every row owned by the user, in foreign-key-safe order.

    Dependents are removed before the account row so a failure part-way through
    never leaves the account alive with partially erased data.
    """
    from sqlalchemy import delete, or_, select

    from app.models.conversation import AIConversation
    from app.models.gamification import (
        ChallengeParticipant,
        UserAchievement,
        UserGamification,
    )
    from app.models.notification import Notification
    from app.models.nutrition import NutritionLog, UserNutritionGoal
    from app.models.recommendation import Recommendation
    from app.models.revoked_token import RevokedRefreshToken
    from app.models.wearable import WearableData
    from app.models.workout import ExercisePerformance, WorkoutSession, WorkoutSessionExercise

    removed: dict[str, int] = {}

    def _purge(key: str, statement) -> None:
        removed[key] = db.execute(statement).rowcount or 0

    session_ids = select(WorkoutSession.id).where(WorkoutSession.user_id == user_id)
    slot_ids = select(WorkoutSessionExercise.id).where(WorkoutSessionExercise.session_id.in_(session_ids))

    _purge(
        "exercise_performances",
        delete(ExercisePerformance).where(ExercisePerformance.session_exercise_id.in_(slot_ids)),
    )
    _purge(
        "workout_session_exercises",
        delete(WorkoutSessionExercise).where(WorkoutSessionExercise.session_id.in_(session_ids)),
    )
    _purge("workout_sessions", delete(WorkoutSession).where(WorkoutSession.user_id == user_id))
    _purge("recommendations", delete(Recommendation).where(Recommendation.user_id == user_id))
    _purge("user_achievements", delete(UserAchievement).where(UserAchievement.user_id == user_id))
    _purge(
        "challenge_participants", delete(ChallengeParticipant).where(ChallengeParticipant.user_id == user_id)
    )
    _purge("wearable_data", delete(WearableData).where(WearableData.user_id == user_id))
    _purge("conversations", delete(AIConversation).where(AIConversation.user_id == user_id))
    _purge("notifications", delete(Notification).where(Notification.user_id == user_id))
    _purge("nutrition_logs", delete(NutritionLog).where(NutritionLog.user_id == user_id))
    _purge("nutrition_goals", delete(UserNutritionGoal).where(UserNutritionGoal.user_id == user_id))
    _purge("gamification", delete(UserGamification).where(UserGamification.user_id == user_id))
    _purge(
        "accessibility_profile", delete(AccessibilityProfile).where(AccessibilityProfile.user_id == user_id)
    )
    _purge("profile", delete(UserProfile).where(UserProfile.user_id == user_id))
    _purge(
        "revoked_refresh_tokens", delete(RevokedRefreshToken).where(RevokedRefreshToken.user_id == user_id)
    )
    _purge(
        "audit_logs", delete(AuditLog).where(or_(AuditLog.actor_id == user_id, AuditLog.target_id == user_id))
    )
    _purge("account", delete(User).where(User.id == user_id))
    return removed


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(settings.RATE_LIMIT_ACCOUNT_DELETE)
async def delete_account(
    request: Request,
    body: AccountDeletionRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Permanently delete the account and every record it owns.

    The current password is required so a leaked access token alone cannot erase
    an account. Retention: the user's own audit trail is removed; a single
    non-identifying audit row records that the deletion happened.
    """
    if not body.confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account deletion must be explicitly confirmed",
        )
    if not verify_password(body.password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Password is incorrect",
        )

    removed = _purge_user_records(current_user.id, db)
    db.add(
        AuditLog(
            actor_id=None,
            target_id=None,
            action=AuditAction.account_deleted,
            resource_type="user",
            after_state={"records_removed": removed},
        )
    )
    db.commit()
    logger.info("Account deleted; %s owned records removed", sum(removed.values()))
