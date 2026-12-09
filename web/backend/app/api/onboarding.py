"""Story onboarding for authenticated web accounts."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.audit import AuditAction, AuditLog
from app.models.nutrition import UserNutritionGoal
from app.models.onboarding import OnboardingJourney
from app.models.profile import AccessibilityProfile, UserProfile
from app.models.user import User
from app.schemas.onboarding import Discover, Environment, Fuel, Mission, Training
from app.services.gamification_service import award_onboarding_points

router = APIRouter()
CHAPTERS = {
    "discover": Discover,
    "mission": Mission,
    "training": Training,
    "environment": Environment,
    "fuel": Fuel,
}
REWARDS = {"discover": 100, "mission": 150, "training": 150, "environment": 150, "fuel": 100, "review": 200}
BADGES = {
    "discover": "Foundation Builder",
    "mission": "Mission Selected",
    "training": "Training Architect",
    "environment": "Studio Ready",
    "fuel": "Fuel Strategist",
    "review": "The Beginning",
}
IDENTITIES = {
    "muscle_gain": "The Muscle Builder",
    "strength": "The Strength Seeker",
    "endurance": "The Distance Runner",
    "weight_loss": "The Momentum Maker",
    "general": "The All-Rounder",
    "maintenance": "The Steady Athlete",
    "flexibility": "The Mobility Explorer",
}


def owner(user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    # Lock an existing row even when two first-time requests race to initialize a draft.
    db.execute(select(User.id).where(User.id == user.id).with_for_update()).one()
    return user


def snapshot(db, user):
    draft = db.get(OnboardingJourney, user.id)
    answers = draft.answers if draft else {}
    done = bool(user.profile and user.profile.onboarding_completed)
    earned = [key for key in CHAPTERS if key in answers]
    if done and draft and all(key in answers for key in CHAPTERS):
        earned.append("review")
    return {
        "version": 1,
        "started": draft is not None,
        "completed": done,
        "answers": answers,
        "current": next((key for key in CHAPTERS if key not in answers), "review"),
        "xp": sum(REWARDS[key] for key in earned),
        "badges": [BADGES[key] for key in earned],
        "identity": IDENTITIES.get(answers.get("mission", {}).get("goal"), "Athlete"),
    }


@router.get("/me")
def me(user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    state = snapshot(db, user)
    defaults = {}
    if user.profile:
        profile = user.profile
        defaults["discover"] = {
            k: getattr(profile, k)
            for k in ("age", "weight_kg", "height_cm", "gender")
            if getattr(profile, k) is not None
        }
        defaults["environment"] = {
            "location": profile.training_location,
            "equipment": profile.available_equipment,
            "exercise_types": profile.preferred_exercise_types,
        }
        defaults["training"] = {
            "fitness_level": profile.fitness_level,
            "minutes": profile.preferred_duration_minutes,
        }
    if user.accessibility_profile:
        access = user.accessibility_profile
        defaults.setdefault("environment", {}).update(
            {
                k: getattr(access, k)
                for k in (
                    "has_visual_impairment",
                    "has_hearing_impairment",
                    "has_mobility_limitation",
                    "reduced_motion",
                    "high_contrast_mode",
                    "font_size_preference",
                )
            }
        )
        defaults["environment"]["limitations"] = access.mobility_notes or ""
    if user.nutrition_goal:
        defaults["fuel"] = {
            "diet": user.nutrition_goal.dietary_preference,
            "objective": user.nutrition_goal.goal_type,
        }
    return {**state, "defaults": defaults}


@router.get("/status")
def status(user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    state = snapshot(db, user)
    return {k: state[k] for k in ("version", "completed", "started", "current", "xp")}


@router.post("/start")
def start(user: User = Depends(owner), db: Session = Depends(get_db)):
    if not db.get(OnboardingJourney, user.id) and not (user.profile and user.profile.onboarding_completed):
        db.add(OnboardingJourney(user_id=user.id))
        db.commit()
    return snapshot(db, user)


@router.put("/chapter/{chapter}")
def save(chapter: str, body: dict, user: User = Depends(owner), db: Session = Depends(get_db)):
    schema = CHAPTERS.get(chapter)
    if schema is None:
        raise HTTPException(404, "Unknown chapter")
    state = snapshot(db, user)
    if (
        not state["started"]
        or state["completed"]
        or (chapter not in state["answers"] and chapter != state["current"])
    ):
        raise HTTPException(409, "Refresh the journey to continue from your saved chapter.")
    try:
        answer = schema.model_validate(body).model_dump()
    except ValidationError as exc:
        issue = exc.errors()[0]
        raise HTTPException(422, f"{issue['loc'][0]}: {issue['msg']}") from exc
    draft = db.get(OnboardingJourney, user.id)
    if chapter not in draft.answers:
        award_onboarding_points(user.id, chapter, BADGES[chapter], REWARDS[chapter], db)
    draft.answers = {**draft.answers, chapter: answer}
    db.commit()
    return snapshot(db, user)


def validated_answers(db, user):
    draft = db.get(OnboardingJourney, user.id)
    if not draft or not all(key in draft.answers for key in CHAPTERS):
        raise HTTPException(409, "Finish each chapter before completing your profile.")
    return {key: schema.model_validate(draft.answers[key]) for key, schema in CHAPTERS.items()}


@router.post("/validate")
def validate(user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    validated_answers(db, user)
    return {"valid": True}


@router.post("/complete")
def complete(user: User = Depends(owner), db: Session = Depends(get_db)):
    if user.profile and user.profile.onboarding_completed:
        return snapshot(db, user)
    data = validated_answers(db, user)
    basic, mission, training, env, fuel = (data[key] for key in CHAPTERS)
    profile = user.profile or UserProfile(user_id=user.id)
    for key in ("age", "height_cm", "weight_kg", "gender"):
        setattr(profile, key, getattr(basic, key))
    profile.primary_goal = {"strength": "muscle_gain", "maintenance": "general"}.get(
        mission.goal, mission.goal
    )
    profile.fitness_level = training.fitness_level
    profile.workout_frequency_per_week = len(training.days)
    profile.preferred_duration_minutes = training.minutes
    profile.training_location = "any" if env.location == "both" else env.location
    profile.available_equipment = env.equipment
    profile.preferred_exercise_types = env.exercise_types
    profile.onboarding_completed = True
    profile.onboarding_last_step = 6
    accessibility = user.accessibility_profile or AccessibilityProfile(user_id=user.id)
    for key in (
        "reduced_motion",
        "high_contrast_mode",
        "has_visual_impairment",
        "has_hearing_impairment",
        "has_mobility_limitation",
        "font_size_preference",
    ):
        setattr(accessibility, key, getattr(env, key))
    accessibility.mobility_notes = env.limitations
    nutrition = user.nutrition_goal or UserNutritionGoal(user_id=user.id)
    nutrition.dietary_preference = "anything" if fuel.diet in ("non_vegetarian", "other") else fuel.diet
    nutrition.goal_type = fuel.objective
    db.add_all(
        [
            profile,
            accessibility,
            nutrition,
            AuditLog(
                actor_id=user.id,
                target_id=user.id,
                action=AuditAction.onboarding_completed,
                resource_type="user",
            ),
        ]
    )
    award_onboarding_points(user.id, "review", BADGES["review"], REWARDS["review"], db)
    db.commit()
    return snapshot(db, user)
