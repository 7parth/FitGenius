"""Account deletion and data-retention behaviour."""

import uuid

from app.models.audit import AuditAction, AuditLog
from app.models.conversation import AIConversation
from app.models.notification import Notification, NotificationType
from app.models.nutrition import NutritionLog
from app.models.user import User
from app.models.wearable import WearableData
from app.models.workout import WorkoutSession


def _register(client, label: str = "deleteme"):
    email = f"{label}-{uuid.uuid4().hex[:8]}@fitgenius.com"
    resp = client.post(
        "/api/auth/register",
        json={"email": email, "password": "TestPass1", "display_name": "Delete Me"},
    )
    assert resp.status_code == 201, resp.text
    payload = resp.json()
    return {"Authorization": f"Bearer {payload['access_token']}"}, payload["user"]["id"], email


def _seed_owned_data(client, db, headers, user_id: str) -> None:
    client.put(
        "/api/profile/basic",
        json={"age": 30, "height_cm": 180.0, "weight_kg": 80.0},
        headers=headers,
    )
    client.put("/api/profile/fitness", json={"fitness_level": "beginner"}, headers=headers)
    client.post("/api/workouts/sessions/start", json={"name": "Deletion Session"}, headers=headers)
    client.post(
        "/api/nutrition/log",
        json={
            "name": "Deletion Meal",
            "meal_type": "lunch",
            "calories": 400,
            "protein_g": 20,
            "carbs_g": 30,
            "fat_g": 10,
        },
        headers=headers,
    )
    db.add(
        Notification(
            user_id=user_id,
            notification_type=NotificationType.system,
            title="Deletion notification",
            body="body",
            payload={},
        )
    )
    db.add(AIConversation(user_id=user_id, title="Deletion thread", messages=[], message_count=0))
    db.add(
        WearableData(
            user_id=user_id,
            source="manual",
            recorded_at="2026-11-01T08:00:00+00:00",
            steps=100,
        )
    )
    db.commit()


class TestAccountDeletion:
    def test_requires_authentication(self, client):
        resp = client.request(
            "DELETE",
            "/api/profile/account",
            json={"password": "TestPass1", "confirm": True},
        )
        assert resp.status_code == 401

    def test_requires_explicit_confirmation(self, client):
        headers, _, _ = _register(client)
        resp = client.request(
            "DELETE",
            "/api/profile/account",
            json={"password": "TestPass1", "confirm": False},
            headers=headers,
        )
        assert resp.status_code == 400
        assert client.get("/api/auth/me", headers=headers).status_code == 200

    def test_rejects_wrong_password(self, client):
        headers, _, _ = _register(client)
        resp = client.request(
            "DELETE",
            "/api/profile/account",
            json={"password": "WrongPass1", "confirm": True},
            headers=headers,
        )
        assert resp.status_code == 401
        assert client.get("/api/auth/me", headers=headers).status_code == 200

    def test_deletes_account_and_all_owned_records(self, client, db):
        headers, user_id, email = _register(client)
        _seed_owned_data(client, db, headers, user_id)

        resp = client.request(
            "DELETE",
            "/api/profile/account",
            json={"password": "TestPass1", "confirm": True},
            headers=headers,
        )
        assert resp.status_code == 204, resp.text

        db.expire_all()
        assert client.get("/api/auth/me", headers=headers).status_code == 401
        assert (
            client.post("/api/auth/login", json={"email": email, "password": "TestPass1"}).status_code == 401
        )

        assert db.query(User).filter(User.id == user_id).count() == 0
        assert db.query(WorkoutSession).filter(WorkoutSession.user_id == user_id).count() == 0
        assert db.query(NutritionLog).filter(NutritionLog.user_id == user_id).count() == 0
        assert db.query(Notification).filter(Notification.user_id == user_id).count() == 0
        assert db.query(AIConversation).filter(AIConversation.user_id == user_id).count() == 0
        assert db.query(WearableData).filter(WearableData.user_id == user_id).count() == 0

    def test_retains_a_non_identifying_audit_record(self, client, db):
        headers, user_id, email = _register(client)
        resp = client.request(
            "DELETE",
            "/api/profile/account",
            json={"password": "TestPass1", "confirm": True},
            headers=headers,
        )
        assert resp.status_code == 204

        db.expire_all()
        record = (
            db.query(AuditLog)
            .filter(AuditLog.action == AuditAction.account_deleted)
            .order_by(AuditLog.created_at.desc())
            .first()
        )
        assert record is not None
        assert record.actor_id is None
        assert record.target_id is None
        blob = str(record.after_state)
        assert email not in blob
        assert user_id not in blob

    def test_leaves_other_accounts_untouched(self, client, db):
        victim_headers, _, _ = _register(client, "victim")
        survivor_headers, survivor_id, survivor_email = _register(client, "survivor")
        _seed_owned_data(client, db, survivor_headers, survivor_id)

        resp = client.request(
            "DELETE",
            "/api/profile/account",
            json={"password": "TestPass1", "confirm": True},
            headers=victim_headers,
        )
        assert resp.status_code == 204

        db.expire_all()
        assert db.query(WorkoutSession).filter(WorkoutSession.user_id == survivor_id).count() == 1
        assert client.get("/api/auth/me", headers=survivor_headers).json()["email"] == survivor_email
