from app.models.gamification import UserGamification

BASE = "/api/onboarding"
CHAPTERS = {
    "discover": {"age": 28, "height_cm": 172, "weight_kg": 65},
    "mission": {"goal": "strength"},
    "training": {"fitness_level": "beginner", "days": ["Mon", "Fri"], "minutes": 45, "split": "Full body"},
    "environment": {"location": "gym", "equipment": ["dumbbells"], "reduced_motion": True},
    "fuel": {
        "diet": "vegan",
        "objective": "performance",
        "allergies": "sesame",
        "restrictions": "tofu",
    },
}


def test_full_journey(client, auth_headers, db):
    assert client.get(BASE + "/me").status_code == 401
    assert client.post(BASE + "/start", headers=auth_headers).json()["current"] == "discover"
    assert client.post(BASE + "/complete", headers=auth_headers).status_code == 409

    def save(key, data):
        return client.put(BASE + "/chapter/" + key, json=data, headers=auth_headers)

    assert save("mission", {"goal": "general"}).status_code == 409
    assert save("discover", {"age": -10}).status_code == 422
    assert save("discover", {**CHAPTERS["discover"], "user_id": "spoof"}).status_code == 422
    for key, data in CHAPTERS.items():
        response = save(key, data)
        assert response.status_code == 200, response.text
        assert save(key, data).json()["xp"] == response.json()["xp"]
        saved = client.get(BASE + "/me", headers=auth_headers).json()
        assert saved["answers"] == response.json()["answers"]
        assert saved["current"] == response.json()["current"]
    assert client.post(BASE + "/validate", headers=auth_headers).json()["valid"]
    for _ in range(2):
        state = client.post(BASE + "/complete", headers=auth_headers).json()
        assert state["completed"] and state["xp"] == 850
    assert len(client.get("/api/gamification/achievements", headers=auth_headers).json()) == 6
    assert db.query(UserGamification).one().total_points == 850
    assert client.get("/api/profile/me", headers=auth_headers).json()["preferred_duration_minutes"] == 45
    assert client.get("/api/nutrition/goals", headers=auth_headers).json()["dietary_preference"] == "vegan"
    meals = client.post("/api/nutrition/ai-recommend", headers=auth_headers, json={"target_meal": "dinner"})
    assert meals.status_code == 200
    assert meals.json()["recommendations"] == []
    assert "food constraints" in meals.json()["rationale"]
    second = client.post(
        "/api/auth/register",
        json={"email": "second@example.net", "password": "AnotherPass1", "display_name": "Another"},
    ).json()
    isolated = client.get(BASE + "/me", headers={"Authorization": "Bearer " + second["access_token"]}).json()
    assert isolated["xp"] == 0 and not isolated["answers"]


def test_supabase_identity_uses_verified_subject(client, registered_user, monkeypatch):
    import json
    from datetime import UTC, datetime, timedelta

    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from jose import jwk, jwt

    from app.core.config import settings

    private = ec.generate_private_key(ec.SECP256R1())
    public = private.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    key = jwk.construct(public, "ES256").to_dict()
    issuer = "https://example.supabase.co/auth/v1"
    monkeypatch.setattr(settings, "SUPABASE_AUTH_ISSUER", issuer)
    monkeypatch.setattr(settings, "SUPABASE_AUTH_PUBLIC_JWKS", json.dumps({"keys": [{**key, "kid": "test"}]}))
    claims = {
        "sub": registered_user["user"]["id"],
        "role": "authenticated",
        "aud": "authenticated",
        "iss": issuer,
        "exp": datetime.now(UTC) + timedelta(minutes=2),
    }

    def request(data):
        token = jwt.encode(data, private, algorithm="ES256", headers={"kid": "test"})
        return client.get(BASE + "/me", headers={"Authorization": "Bearer " + token})

    assert request(claims).status_code == 200
    assert request({**claims, "aud": "other"}).status_code == 401
    assert request({**claims, "sub": "unknown"}).status_code == 401
    assert request({**claims, "role": "anon"}).status_code == 401
