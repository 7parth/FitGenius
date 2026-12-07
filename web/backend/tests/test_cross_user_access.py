"""Cross-user ownership checks.

Every persisted resource must reject another account's access attempt and must
never leak that data in a list or export response.
"""

import uuid


def _register(client, label: str):
    email = f"{label}-{uuid.uuid4().hex[:8]}@fitgenius.com"
    resp = client.post(
        "/api/auth/register",
        json={"email": email, "password": "TestPass1", "display_name": f"{label.title()} User"},
    )
    assert resp.status_code == 201, resp.text
    payload = resp.json()
    return {"Authorization": f"Bearer {payload['access_token']}"}, payload["user"]["id"], email


def _owner_and_attacker(client):
    return _register(client, "owner"), _register(client, "attacker")


class TestWorkoutOwnership:
    def test_session_is_scoped_to_its_owner(self, client):
        (owner_headers, _, _), (attacker_headers, _, _) = _owner_and_attacker(client)
        created = client.post(
            "/api/workouts/sessions/start",
            json={"name": "Owner Session"},
            headers=owner_headers,
        )
        assert created.status_code == 201, created.text
        session_id = created.json()["id"]

        assert client.get(f"/api/workouts/sessions/{session_id}", headers=owner_headers).status_code == 200
        assert client.get(f"/api/workouts/sessions/{session_id}", headers=attacker_headers).status_code == 403
        assert (
            client.post(f"/api/workouts/sessions/{session_id}/complete", headers=attacker_headers).status_code
            == 403
        )
        assert (
            client.post(f"/api/workouts/sessions/{session_id}/abandon", headers=attacker_headers).status_code
            == 403
        )
        assert client.get("/api/workouts/history", headers=attacker_headers).json()["total"] == 0


class TestNutritionOwnership:
    def test_meal_cannot_be_deleted_or_counted_for_another_user(self, client):
        (owner_headers, _, _), (attacker_headers, _, _) = _owner_and_attacker(client)
        meal = client.post(
            "/api/nutrition/log",
            json={
                "name": "OWNER-SECRET-MEAL",
                "meal_type": "lunch",
                "calories": 500,
                "protein_g": 30,
                "carbs_g": 40,
                "fat_g": 15,
            },
            headers=owner_headers,
        )
        assert meal.status_code == 201, meal.text
        meal_id = meal.json()["id"]

        assert client.delete(f"/api/nutrition/log/{meal_id}", headers=attacker_headers).status_code == 404
        attacker_summary = client.get("/api/nutrition/today", headers=attacker_headers).json()
        assert attacker_summary["total_calories"] == 0
        assert attacker_summary["logs"] == []
        assert client.get("/api/nutrition/logs/recent", headers=attacker_headers).json() == []
        assert client.get("/api/nutrition/logs/recent", headers=owner_headers).json()[0]["id"] == meal_id

        assert client.delete(f"/api/nutrition/log/{meal_id}", headers=owner_headers).status_code == 204


class TestNotificationOwnership:
    def test_notification_is_not_readable_or_deletable_by_others(self, client, db):
        from app.models.notification import Notification, NotificationType

        (owner_headers, owner_id, _), (attacker_headers, _, _) = _owner_and_attacker(client)
        notif = Notification(
            user_id=owner_id,
            notification_type=NotificationType.system,
            title="Owner only",
            body="private",
            payload={},
        )
        db.add(notif)
        db.commit()
        db.refresh(notif)

        assert (
            client.patch(f"/api/notifications/{notif.id}/read", headers=attacker_headers).status_code == 404
        )
        assert client.delete(f"/api/notifications/{notif.id}", headers=attacker_headers).status_code == 404
        assert client.get("/api/notifications", headers=attacker_headers).json()["total"] == 0
        assert client.patch(f"/api/notifications/{notif.id}/read", headers=owner_headers).status_code == 200


class TestConversationOwnership:
    def test_conversation_is_not_readable_or_deletable_by_others(self, client, db):
        from app.models.conversation import AIConversation

        (owner_headers, owner_id, _), (attacker_headers, _, _) = _owner_and_attacker(client)
        conv = AIConversation(
            user_id=owner_id,
            title="Owner thread",
            messages=[{"role": "user", "content": "private", "ts": "2026-11-01T08:00:00+00:00"}],
            message_count=1,
        )
        db.add(conv)
        db.commit()
        db.refresh(conv)

        assert client.get(f"/api/coach/conversations/{conv.id}", headers=attacker_headers).status_code == 404
        assert (
            client.delete(f"/api/coach/conversations/{conv.id}", headers=attacker_headers).status_code == 404
        )
        assert client.get("/api/coach/conversations", headers=attacker_headers).json() == []
        assert client.get(f"/api/coach/conversations/{conv.id}", headers=owner_headers).status_code == 200


class TestWearableOwnership:
    def test_wearable_rows_are_scoped_to_the_requesting_user(self, client, db):
        from app.models.wearable import WearableData

        (owner_headers, owner_id, _), (attacker_headers, _, _) = _owner_and_attacker(client)
        db.add(
            WearableData(
                user_id=owner_id,
                source="manual",
                recorded_at="2026-11-01T08:00:00+00:00",
                steps=9000,
            )
        )
        db.commit()

        assert client.get("/api/wearables/data", headers=attacker_headers).json() == []
        owner_rows = client.get("/api/wearables/data", headers=owner_headers).json()
        assert len(owner_rows) == 1
        assert owner_rows[0]["steps"] == 9000


class TestPoseOwnership:
    def test_pose_set_cannot_be_recorded_against_another_users_session(self, client, db):
        from app.models.exercise import Exercise
        from app.models.workout import WorkoutSessionExercise

        (owner_headers, _, _), (attacker_headers, _, _) = _owner_and_attacker(client)
        exercise = Exercise(
            name="Ownership Squat",
            slug=f"ownership-squat-{uuid.uuid4().hex[:6]}",
            category="strength",
            difficulty="beginner",
            primary_muscles=["legs"],
            supports_pose_analysis=True,
            pose_model_key="squat",
            is_active=True,
        )
        db.add(exercise)
        db.commit()

        recorded = client.post(
            "/api/pose/sessions/record",
            json={"exercise_key": "squat", "set_number": 1, "pose_score": 91, "reps_completed": 10},
            headers=owner_headers,
        )
        assert recorded.status_code == 201, recorded.text
        session_exercise_id = recorded.json()["session_exercise_id"]
        assert db.get(WorkoutSessionExercise, session_exercise_id) is not None

        hijack = client.post(
            "/api/pose/sessions/record",
            json={
                "session_exercise_id": session_exercise_id,
                "set_number": 2,
                "pose_score": 10,
                "reps_completed": 1,
            },
            headers=attacker_headers,
        )
        assert hijack.status_code == 404
        assert client.get("/api/pose/sessions/history", headers=attacker_headers).json() == []
        assert len(client.get("/api/pose/sessions/history", headers=owner_headers).json()) == 1


class TestExportOwnership:
    def test_export_contains_only_the_requesting_account(self, client):
        (owner_headers, _, owner_email), (attacker_headers, _, attacker_email) = _owner_and_attacker(client)
        client.post(
            "/api/workouts/sessions/start",
            json={"name": "OWNER-SECRET-SESSION"},
            headers=owner_headers,
        )
        client.post(
            "/api/nutrition/log",
            json={
                "name": "OWNER-SECRET-MEAL",
                "meal_type": "dinner",
                "calories": 600,
                "protein_g": 40,
                "carbs_g": 45,
                "fat_g": 20,
            },
            headers=owner_headers,
        )

        exported = client.get("/api/profile/export", headers=attacker_headers)
        assert exported.status_code == 200
        assert owner_email not in exported.text
        assert "OWNER-SECRET" not in exported.text

        attacker_data = exported.json()
        assert attacker_data["user_account"]["email"] == attacker_email
        assert attacker_data["workout_history"] == []

        owner_data = client.get("/api/profile/export", headers=owner_headers).json()
        assert len(owner_data["workout_history"]) == 1
