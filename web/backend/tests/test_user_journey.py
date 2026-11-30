"""Cross-endpoint regression test for the core web user journey."""

import uuid


def test_register_onboard_recommend_log_complete_and_export(client, db):
    from app.models.exercise import Exercise

    exercises = []
    for index in range(6):
        exercise = Exercise(
            name=f"Journey Chest Exercise {index}",
            slug=f"journey-chest-{index}-{uuid.uuid4().hex[:6]}",
            category="strength",
            difficulty="beginner",
            primary_muscles=["chest"],
            default_sets=3,
            default_reps=10,
            rest_seconds=60,
            is_active=True,
        )
        db.add(exercise)
        exercises.append(exercise)
    db.commit()

    registration = client.post(
        "/api/auth/register",
        json={
            "email": f"journey-{uuid.uuid4().hex[:8]}@fitgenius.com",
            "password": "JourneyPass1",
            "display_name": "Journey Tester",
        },
    )
    assert registration.status_code == 201
    auth = registration.json()
    assert auth["user"]["onboarding_completed"] is False
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    onboarding = client.post(
        "/api/profile/onboarding/complete",
        headers=headers,
        json={
            "basic": {"age": 31},
            "fitness": {
                "fitness_level": "beginner",
                "primary_goal": "muscle_gain",
                "preferred_duration_minutes": 45,
                "available_equipment": ["bodyweight"],
            },
            "accessibility": {},
        },
    )
    assert onboarding.status_code == 200
    assert onboarding.json()["onboarding_completed"] is True

    exercise_list = client.get("/api/exercises?search=Journey", headers=headers)
    assert exercise_list.status_code == 200
    assert exercise_list.json()["total"] == 6

    generated = client.post(
        "/api/recommendations/generate",
        headers=headers,
        json={
            "primary_goal": "muscle_gain",
            "fitness_level": "beginner",
            "available_equipment": ["bodyweight"],
            "target_duration_minutes": 45,
            "target_muscles": ["chest"],
        },
    )
    assert generated.status_code == 201
    plan = generated.json()
    assert plan["stage"] == "rule_based"
    assert plan["payload"]["estimated_duration_minutes"] == 45
    assert plan["payload"]["exercises"]

    session_response = client.post(
        "/api/workouts/sessions/start",
        headers=headers,
        json={
            "name": "Journey Workout",
            "exercises": plan["payload"]["exercises"],
        },
    )
    assert session_response.status_code == 201
    session = session_response.json()
    assert len(session["exercises"]) == len(plan["payload"]["exercises"])

    first_exercise = session["exercises"][0]
    logged = client.post(
        f"/api/workouts/sessions/{session['id']}/exercises/{first_exercise['id']}/log",
        headers=headers,
        json={"set_number": 1, "reps_completed": 10, "weight_kg": 20},
    )
    assert logged.status_code == 200
    assert logged.json()["exercises"][0]["performances"][0]["reps_completed"] == 10

    completed = client.post(f"/api/workouts/sessions/{session['id']}/complete", headers=headers)
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"

    history = client.get("/api/workouts/history", headers=headers)
    assert history.status_code == 200
    assert history.json()["total"] == 1
    assert history.json()["items"][0]["id"] == session["id"]

    leaderboard = client.get("/api/gamification/leaderboard", headers=headers)
    assert leaderboard.status_code == 200
    assert leaderboard.json()["current_user_rank"] == 1
    current_entry = next(entry for entry in leaderboard.json()["entries"] if entry["is_current_user"])
    assert current_entry["display_name"] == "Journey Tester"
    assert current_entry["total_points"] > 0

    from app.models.gamification import Challenge

    challenge = Challenge(
        title="Journey Week",
        description="Complete two workouts.",
        challenge_type="weekly",
        points_reward=100,
        goal_criteria={"type": "workouts_completed", "target": 2},
        starts_at="2026-11-01T00:00:00+00:00",
        ends_at="2026-11-30T23:59:59+00:00",
        is_active=True,
    )
    db.add(challenge)
    db.commit()

    challenges = client.get("/api/gamification/challenges", headers=headers)
    assert challenges.status_code == 200
    assert challenges.json()[0]["is_joined"] is False
    joined = client.post(
        "/api/gamification/challenges/join",
        headers=headers,
        json={"challenge_id": challenge.id},
    )
    assert joined.status_code == 200
    challenges_after_join = client.get("/api/gamification/challenges", headers=headers)
    assert challenges_after_join.json()[0]["is_joined"] is True
    assert challenges_after_join.json()[0]["progress"] == 0

    feedback = client.post(
        "/api/recommendations/feedback",
        headers=headers,
        json={"recommendation_id": plan["id"], "is_accepted": True, "rating": "just_right"},
    )
    assert feedback.status_code == 200

    exported = client.get("/api/profile/export", headers=headers)
    assert exported.status_code == 200
    assert exported.json()["workout_history"][0]["id"] == session["id"]


def test_profile_nutrition_coach_pose_and_notifications_persist(client, db):
    """Second journey: the account surfaces added after launch persist their data."""
    from app.models.exercise import Exercise
    from app.models.notification import Notification, NotificationType

    registration = client.post(
        "/api/auth/register",
        json={
            "email": f"surfaces-{uuid.uuid4().hex[:8]}@fitgenius.com",
            "password": "SurfacesPass1",
            "display_name": "Surfaces Tester",
        },
    )
    assert registration.status_code == 201
    headers = {"Authorization": f"Bearer {registration.json()['access_token']}"}
    user_id = registration.json()["user"]["id"]

    onboarding = client.post(
        "/api/profile/onboarding/complete",
        headers=headers,
        json={
            "basic": {"age": 30},
            "fitness": {"fitness_level": "beginner", "primary_goal": "general"},
            "accessibility": {},
        },
    )
    assert onboarding.status_code == 200

    # Profile changes are persisted and readable after the update.
    updated = client.put(
        "/api/profile/basic",
        headers=headers,
        json={"age": 34, "height_cm": 178, "weight_kg": 71.5},
    )
    assert updated.status_code == 200
    profile = client.get("/api/profile/me", headers=headers).json()
    assert profile["age"] == 34
    assert profile["weight_kg"] == 71.5

    # Nutrition goals and meal logging.
    goals = client.put(
        "/api/nutrition/goals",
        headers=headers,
        json={
            "target_calories": 2400,
            "target_protein_g": 160,
            "target_carbs_g": 240,
            "target_fat_g": 70,
            "dietary_preference": "vegetarian",
        },
    )
    assert goals.status_code == 200
    assert goals.json()["target_calories"] == 2400

    meal = client.post(
        "/api/nutrition/log",
        headers=headers,
        json={
            "name": "Oatmeal and berries",
            "meal_type": "breakfast",
            "calories": 420,
            "protein_g": 22,
            "carbs_g": 58,
            "fat_g": 9,
        },
    )
    assert meal.status_code == 201
    summary = client.get("/api/nutrition/today", headers=headers).json()
    assert summary["total_calories"] == 420
    assert summary["goal"]["target_calories"] == 2400
    assert [entry["name"] for entry in summary["logs"]] == ["Oatmeal and berries"]

    # Coach conversations keep their transcript.
    reply = client.post(
        "/api/coach/message",
        headers=headers,
        json={"content": "Give me one way to make my squat safer for my knees."},
    )
    assert reply.status_code == 200
    conversation_id = reply.json()["conversation_id"]
    assert len(reply.json()["reply"]) > 20
    conversations = client.get("/api/coach/conversations", headers=headers).json()
    assert [item["id"] for item in conversations] == [conversation_id]
    transcript = client.get(f"/api/coach/conversations/{conversation_id}", headers=headers).json()
    assert len(transcript["messages"]) == 2

    # Pose sets create a workout session and are listed in pose history.
    db.add(
        Exercise(
            name="Journey Squat",
            slug=f"journey-squat-{uuid.uuid4().hex[:6]}",
            category="strength",
            difficulty="beginner",
            primary_muscles=["legs"],
            supports_pose_analysis=True,
            pose_model_key="squat",
            is_active=True,
        )
    )
    db.commit()
    pose = client.post(
        "/api/pose/sessions/record",
        headers=headers,
        json={"exercise_key": "squat", "set_number": 1, "pose_score": 88, "reps_completed": 12},
    )
    assert pose.status_code == 201, pose.text
    assert pose.json()["session_id"]
    history = client.get("/api/pose/sessions/history", headers=headers).json()
    assert history[0]["pose_score"] == 88
    assert history[0]["reps_completed"] == 12

    # Notification lifecycle.
    db.add(
        Notification(
            user_id=user_id,
            notification_type=NotificationType.streak_milestone,
            title="Three day streak",
            body="Keep it going.",
            payload={},
        )
    )
    db.commit()
    assert client.get("/api/notifications/unread-count", headers=headers).json()["unread_count"] == 1
    listed = client.get("/api/notifications", headers=headers).json()
    notification_id = listed["items"][0]["id"]
    assert client.patch(f"/api/notifications/{notification_id}/read", headers=headers).status_code == 200
    assert client.get("/api/notifications/unread-count", headers=headers).json()["unread_count"] == 0

    # The personal-data export carries the continuation surfaces too.
    exported = client.get("/api/profile/export", headers=headers).json()
    assert exported["nutrition_goal"]["dietary_preference"] == "vegetarian"
    assert [entry["name"] for entry in exported["nutrition_logs"]] == ["Oatmeal and berries"]
    assert len(exported["coach_conversations"]) == 1
    assert exported["coach_conversations"][0]["messages"][0]["role"] == "user"
    assert [item["title"] for item in exported["notifications"]] == ["Three day streak"]
