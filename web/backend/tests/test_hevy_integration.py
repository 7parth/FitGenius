"""
Backend unit tests for the Hevy OAuth integration.

All Hevy HTTP calls are mocked — no real network requests are made.
Uses the shared `client`, `auth_headers`, and `db` fixtures from conftest.py.

Groups:
  1. Connect endpoint
  2. Callback endpoint
  3. Status endpoint
  4. Disconnect endpoint
  5. Token manager (unit)
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
from cryptography.fernet import Fernet
from sqlalchemy.orm import Session

# ---------------------------------------------------------------------------
# Encryption key setup — patch settings BEFORE any crypto operation runs.
# settings is already loaded (cached) by conftest.py's app import, so we
# patch the attribute on the live object and clear the _fernet lru_cache.
# ---------------------------------------------------------------------------

_TEST_FERNET_KEY = Fernet.generate_key().decode()


@pytest.fixture(autouse=True)
def patch_hevy_encryption_key():
    """Inject a valid Fernet key into settings and reset the cached Fernet instance."""
    from app.core.config import settings
    from app.services import hevy_token_manager

    original = settings.HEVY_ENCRYPTION_KEY
    settings.HEVY_ENCRYPTION_KEY = _TEST_FERNET_KEY
    hevy_token_manager._fernet.cache_clear()

    yield

    settings.HEVY_ENCRYPTION_KEY = original
    hevy_token_manager._fernet.cache_clear()


# ---------------------------------------------------------------------------
# Local imports (after key patch fixture is defined)
# ---------------------------------------------------------------------------

from app.api.integrations import get_http_client, get_state_store  # noqa: E402
from app.core.hevy_state import InMemoryStateStore  # noqa: E402
from app.main import app as the_app  # noqa: E402
from app.models.hevy import HevyConnection  # noqa: E402
from app.services.hevy_token_manager import (  # noqa: E402
    decrypt_token,
    encrypt_token,
    get_valid_token,
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _make_hevy_connection(db: Session, user_id: str, **kwargs) -> HevyConnection:
    """Insert a minimal HevyConnection row for the given user and return it."""
    defaults = {
        "user_id": user_id,
        "hevy_user_id": "hevy-user-123",
        "hevy_username": "test_hevy_user",
        "profile_pic_url": None,
        "encrypted_access_token": encrypt_token("access-token-value"),
        "encrypted_refresh_token": encrypt_token("refresh-token-value"),
        "token_expires_at": datetime.now(UTC) + timedelta(hours=2),
        "scope": "read-workout",
        "connected_at": datetime.now(UTC),
        **kwargs,
    }
    conn = HevyConnection(**defaults)
    db.add(conn)
    db.commit()
    db.refresh(conn)
    return conn


def _fresh_state_store() -> InMemoryStateStore:
    return InMemoryStateStore(ttl_seconds=300)


def _make_fake_http_client(post_return_value: MagicMock) -> AsyncMock:
    """Return an AsyncMock that behaves like httpx.AsyncClient."""
    fake = AsyncMock(spec=httpx.AsyncClient)
    fake.post = AsyncMock(return_value=post_return_value)
    return fake


# get_http_client is an async generator — dependency overrides must also be
# async generators (or regular sync generators) for FastAPI to call them correctly.
def _make_http_client_override(fake_client: AsyncMock):
    async def _override():
        yield fake_client

    return _override


# ---------------------------------------------------------------------------
# Group 1 — Connect endpoint
# ---------------------------------------------------------------------------


class TestHevyConnect:
    def test_connect_requires_auth(self, client):
        """GET /api/integrations/hevy/connect without JWT → 401."""
        resp = client.get("/api/integrations/hevy/connect")
        assert resp.status_code == 401

    def test_connect_returns_authorization_url(self, client, auth_headers):
        """Authenticated user gets back a well-formed authorization URL."""
        store = _fresh_state_store()
        the_app.dependency_overrides[get_state_store] = lambda: store

        try:
            resp = client.get("/api/integrations/hevy/connect", headers=auth_headers)
        finally:
            the_app.dependency_overrides.pop(get_state_store, None)

        assert resp.status_code == 200
        data = resp.json()
        assert "authorization_url" in data
        url = data["authorization_url"]
        assert url.startswith("https://hevy.com/oauth/authorize")
        assert "client_id=test-client-id" in url
        assert "state=" in url
        assert "redirect_uri=" in url

    def test_connect_409_when_already_connected(self, client, auth_headers, db, registered_user):
        """409 when a HevyConnection row already exists for the user."""
        user_id = registered_user["user"]["id"]
        _make_hevy_connection(db, user_id)

        store = _fresh_state_store()
        the_app.dependency_overrides[get_state_store] = lambda: store

        try:
            resp = client.get("/api/integrations/hevy/connect", headers=auth_headers)
        finally:
            the_app.dependency_overrides.pop(get_state_store, None)

        assert resp.status_code == 409
        assert "already connected" in resp.json()["detail"].lower()


# ---------------------------------------------------------------------------
# Group 2 — Callback endpoint
# ---------------------------------------------------------------------------


class TestHevyCallback:
    def test_callback_error_param_redirects(self, client):
        """?error=access_denied → 307 redirect with hevy=error in URL."""
        resp = client.get(
            "/api/integrations/hevy/callback?error=access_denied&state=anything",
            follow_redirects=False,
        )
        assert resp.status_code == 307
        assert "hevy=error" in resp.headers["location"]

    def test_callback_invalid_state_redirects(self, client):
        """State token not in store → 307 redirect with reason=invalid_state."""
        store = _fresh_state_store()
        the_app.dependency_overrides[get_state_store] = lambda: store

        try:
            resp = client.get(
                "/api/integrations/hevy/callback?code=somecode&state=not-a-real-state",
                follow_redirects=False,
            )
        finally:
            the_app.dependency_overrides.pop(get_state_store, None)

        assert resp.status_code == 307
        location = resp.headers["location"]
        assert "invalid_state" in location

    def test_callback_happy_path(self, client, db, registered_user):
        """
        Valid state + mocked token exchange + mocked profile → 307 to ?hevy=connected,
        and a HevyConnection row is created in the DB with encrypted tokens.
        """
        user_id = registered_user["user"]["id"]

        store = _fresh_state_store()
        state_token = store.create_state(user_id)

        # Fake token exchange response
        token_resp = MagicMock(spec=httpx.Response)
        token_resp.is_success = True
        token_resp.json.return_value = {
            "access_token": "new-access-token",
            "refresh_token": "new-refresh-token",
            "expires_in": 3600,
        }
        fake_client = _make_fake_http_client(token_resp)

        # Patch HevyClient.get_profile so it returns a profile dict
        import app.api.integrations as integrations_module

        original_hevy_client_cls = integrations_module.HevyClient

        class FakeHevyClient:
            def __init__(self, access_token, client=None):
                pass

            async def get_profile(self):
                return {"id": "hevy-456", "username": "mock_user", "profile_pic_url": None}

        the_app.dependency_overrides[get_state_store] = lambda: store
        the_app.dependency_overrides[get_http_client] = _make_http_client_override(fake_client)
        integrations_module.HevyClient = FakeHevyClient

        try:
            resp = client.get(
                f"/api/integrations/hevy/callback?code=auth-code&state={state_token}",
                follow_redirects=False,
            )
        finally:
            the_app.dependency_overrides.pop(get_state_store, None)
            the_app.dependency_overrides.pop(get_http_client, None)
            integrations_module.HevyClient = original_hevy_client_cls

        assert resp.status_code == 307
        assert "hevy=connected" in resp.headers["location"]

        conn = db.query(HevyConnection).filter(HevyConnection.user_id == user_id).first()
        assert conn is not None
        assert decrypt_token(conn.encrypted_access_token) == "new-access-token"
        assert conn.hevy_username == "mock_user"

    def test_callback_token_exchange_failure(self, client, registered_user):
        """Token exchange returns 400 → 307 redirect with reason=token_exchange_failed."""
        user_id = registered_user["user"]["id"]

        store = _fresh_state_store()
        state_token = store.create_state(user_id)

        fail_resp = MagicMock(spec=httpx.Response)
        fail_resp.is_success = False
        fail_resp.status_code = 400
        fake_client = _make_fake_http_client(fail_resp)

        the_app.dependency_overrides[get_state_store] = lambda: store
        the_app.dependency_overrides[get_http_client] = _make_http_client_override(fake_client)

        try:
            resp = client.get(
                f"/api/integrations/hevy/callback?code=bad-code&state={state_token}",
                follow_redirects=False,
            )
        finally:
            the_app.dependency_overrides.pop(get_state_store, None)
            the_app.dependency_overrides.pop(get_http_client, None)

        assert resp.status_code == 307
        assert "token_exchange_failed" in resp.headers["location"]


# ---------------------------------------------------------------------------
# Group 3 — Status endpoint
# ---------------------------------------------------------------------------


class TestHevyStatus:
    def test_status_not_connected(self, client, auth_headers):
        """No HevyConnection row → {connected: false}."""
        resp = client.get("/api/integrations/hevy/status", headers=auth_headers)
        assert resp.status_code == 200
        data = resp.json()
        assert data["connected"] is False

    def test_status_connected(self, client, auth_headers, db, registered_user):
        """Existing row → {connected: true, hevy_username: ...}, no token fields."""
        user_id = registered_user["user"]["id"]
        _make_hevy_connection(db, user_id)

        resp = client.get("/api/integrations/hevy/status", headers=auth_headers)
        assert resp.status_code == 200
        data = resp.json()
        assert data["connected"] is True
        assert data["hevy_username"] == "test_hevy_user"
        # Tokens must NOT appear in the response
        assert "access_token" not in data
        assert "refresh_token" not in data
        assert "encrypted_access_token" not in data


# ---------------------------------------------------------------------------
# Group 4 — Disconnect endpoint
# ---------------------------------------------------------------------------


class TestHevyDisconnect:
    def test_disconnect_no_connection_404(self, client, auth_headers):
        """No connection row → 404."""
        resp = client.post("/api/integrations/hevy/disconnect", headers=auth_headers)
        assert resp.status_code == 404

    def test_disconnect_success(self, client, auth_headers, db, registered_user):
        """Existing row → 200 {disconnected: true}, row deleted."""
        user_id = registered_user["user"]["id"]
        _make_hevy_connection(db, user_id)

        resp = client.post("/api/integrations/hevy/disconnect", headers=auth_headers)
        assert resp.status_code == 200
        assert resp.json()["disconnected"] is True

        # Verify row is gone
        conn = db.query(HevyConnection).filter(HevyConnection.user_id == user_id).first()
        assert conn is None


# ---------------------------------------------------------------------------
# Group 5 — Token manager (unit)
# ---------------------------------------------------------------------------


class TestTokenManager:
    def test_encrypt_decrypt_roundtrip(self):
        """encrypt_token followed by decrypt_token returns the original string."""
        plaintext = "super-secret-access-token-abc123"
        ciphertext = encrypt_token(plaintext)
        assert ciphertext != plaintext
        assert decrypt_token(ciphertext) == plaintext

    @pytest.mark.anyio
    async def test_get_valid_token_cache_hit(self, db, registered_user):
        """
        HevyConnection with token_expires_at = now + 2h → decrypted access token
        returned without any HTTP call.
        """
        user_id = registered_user["user"]["id"]
        conn = HevyConnection(
            user_id=user_id,
            hevy_user_id="x",
            hevy_username="x",
            encrypted_access_token=encrypt_token("cached-access-token"),
            encrypted_refresh_token=encrypt_token("cached-refresh-token"),
            token_expires_at=datetime.now(UTC) + timedelta(hours=2),
            connected_at=datetime.now(UTC),
        )
        db.add(conn)
        db.commit()

        # Pass None as http_client — if a network call were made it would fail
        result = await get_valid_token(user_id, db, http_client=None)
        assert result == "cached-access-token"

    @pytest.mark.anyio
    async def test_get_valid_token_refresh(self, db, registered_user):
        """
        token_expires_at within 60s threshold → token refresh is triggered,
        row updated with new tokens.
        """
        user_id = registered_user["user"]["id"]
        conn = HevyConnection(
            user_id=user_id,
            hevy_user_id="x",
            hevy_username="x",
            encrypted_access_token=encrypt_token("old-access-token"),
            encrypted_refresh_token=encrypt_token("old-refresh-token"),
            # Expires in 30 seconds — within the 60s refresh window
            token_expires_at=datetime.now(UTC) + timedelta(seconds=30),
            connected_at=datetime.now(UTC),
        )
        db.add(conn)
        db.commit()

        refresh_resp = MagicMock(spec=httpx.Response)
        refresh_resp.is_success = True
        refresh_resp.json.return_value = {
            "access_token": "refreshed-access-token",
            "refresh_token": "refreshed-refresh-token",
            "expires_in": 3600,
        }
        fake_client = AsyncMock(spec=httpx.AsyncClient)
        fake_client.post = AsyncMock(return_value=refresh_resp)

        result = await get_valid_token(user_id, db, http_client=fake_client)
        assert result == "refreshed-access-token"

        db.refresh(conn)
        assert decrypt_token(conn.encrypted_access_token) == "refreshed-access-token"


def test_sync_with_injected_http_client(client, db, registered_user, auth_headers, monkeypatch):
    """A plain HTTP client must use the Hevy URL and bearer token on every page."""
    from app.core.config import settings

    monkeypatch.setattr(settings, "HEVY_API_BASE", "https://hevy.test/")
    _make_hevy_connection(db, registered_user["user"]["id"])
    pages = []

    def upstream(request: httpx.Request):
        assert request.url.scheme == "https"
        assert request.url.host == "hevy.test"
        assert request.url.path == "/v1/workouts"
        assert request.headers["Authorization"] == "Bearer access-token-value"
        page = int(request.url.params["page"])
        pages.append(page)
        return httpx.Response(200, json={
            "page_count": 2,
            "workouts": [{"id": f"workout-{page}", "title": "Test workout", "exercises": []}],
        })

    async def transport():
        async with httpx.AsyncClient(transport=httpx.MockTransport(upstream)) as http_client:
            yield http_client
            assert "Authorization" not in http_client.headers

    the_app.dependency_overrides[get_http_client] = transport
    try:
        for imported, skipped in [(2, 0), (0, 2)]:
            response = client.post("/api/integrations/hevy/sync", headers=auth_headers)
            assert response.status_code == 200
            result = response.json()
            assert (result["imported"], result["skipped"], result["errors"]) == (imported, skipped, 0)
        assert pages == [1, 2, 1, 2]
    finally:
        the_app.dependency_overrides.pop(get_http_client, None)


def test_sync_batches_exercises_and_reuses_placeholders(
    client, db, registered_user, auth_headers, monkeypatch
):
    """Multi-page workouts with shared exercises import cleanly and remain idempotent."""
    from app.core.config import settings
    from app.models.exercise import Exercise
    from app.models.workout import ExercisePerformance, WorkoutSession

    monkeypatch.setattr(settings, "HEVY_API_BASE", "https://hevy.test")
    monkeypatch.setattr("app.services.hevy_client.HevyClient.RETRY_BACKOFF_SECONDS", (0.0, 0.0))
    _make_hevy_connection(db, registered_user["user"]["id"])

    payload_by_page = {
        1: {
            "page_count": 3,
            "workouts": [
                {
                    "id": "w-1",
                    "title": "Push A",
                    "start_time": "2026-12-01T10:00:00Z",
                    "end_time": "2026-12-01T10:50:00Z",
                    "exercises": [
                        {
                            "exercise_template_id": "tpl-bench",
                            "title": "Barbell Bench Press Test",
                            "sets": [
                                {"index": 0, "reps": 8, "weight_kg": 80.0, "rpe": 8},
                                {"index": 1, "reps": 8, "weight_kg": 80.0, "rpe": 8.5},
                            ],
                        }
                    ],
                }
            ],
        },
        2: {
            "page_count": 3,
            "workouts": [
                {
                    "id": "w-2",
                    "title": "Push B",
                    "start_time": "2026-12-03T10:00:00Z",
                    "end_time": "2026-12-03T10:45:00Z",
                    "exercises": [
                        {
                            "exercise_template_id": "tpl-bench",
                            "title": "Barbell Bench Press Test",
                            "sets": [{"index": 0, "reps": 10, "weight_kg": 75.0}],
                        }
                    ],
                }
            ],
        },
        3: {
            "page_count": 3,
            "workouts": [
                {
                    "id": "w-3",
                    "title": "Leg Day",
                    "exercises": [
                        {
                            "exercise_template_id": "tpl-squat-new",
                            "title": "Safety Bar Squat Test",
                            "sets": [{"index": 0, "reps": 5, "weight_kg": 100.0}],
                        }
                    ],
                }
            ],
        },
    }

    def upstream(request: httpx.Request):
        page = int(request.url.params["page"])
        return httpx.Response(200, json=payload_by_page[page])

    async def transport():
        async with httpx.AsyncClient(transport=httpx.MockTransport(upstream)) as http_client:
            yield http_client

    the_app.dependency_overrides[get_http_client] = transport
    try:
        res1 = client.post("/api/integrations/hevy/sync", headers=auth_headers)
        assert res1.status_code == 200
        assert res1.json()["imported"] == 3
        assert res1.json()["skipped"] == 0
        assert res1.json()["errors"] == 0

        # Bench template appeared in two workouts but must produce only 1 placeholder Exercise.
        bench_rows = (
            db.query(Exercise).filter(Exercise.hevy_exercise_template_id == "tpl-bench").all()
        )
        assert len(bench_rows) == 1

        # Verify volumes & sets persisted properly
        sessions = (
            db.query(WorkoutSession)
            .filter(WorkoutSession.user_id == registered_user["user"]["id"])
            .all()
        )
        assert len(sessions) == 3
        total_sets = db.query(ExercisePerformance).count()
        assert total_sets == 4

        # Second sync skips all 3 in O(1)
        res2 = client.post("/api/integrations/hevy/sync", headers=auth_headers)
        assert res2.status_code == 200
        assert (res2.json()["imported"], res2.json()["skipped"]) == (0, 3)
    finally:
        the_app.dependency_overrides.pop(get_http_client, None)


def test_sync_retries_write_timeout_and_recovers(
    client, db, registered_user, auth_headers, monkeypatch
):
    """A transient WriteTimeout on Hevy API retries cleanly instead of crashing."""
    from app.core.config import settings

    monkeypatch.setattr(settings, "HEVY_API_BASE", "https://hevy.test")
    monkeypatch.setattr("app.services.hevy_client.HevyClient.RETRY_BACKOFF_SECONDS", (0.0, 0.0))
    _make_hevy_connection(db, registered_user["user"]["id"])

    calls = 0

    def upstream(request: httpx.Request):
        nonlocal calls
        calls += 1
        if calls == 1:
            raise httpx.WriteTimeout("Simulated write stall", request=request)
        assert request.headers.get("Connection") == "close"
        return httpx.Response(
            200,
            json={
                "page_count": 1,
                "workouts": [{"id": "w-retry-ok", "title": "Recovered Workout", "exercises": []}],
            },
        )

    async def transport():
        async with httpx.AsyncClient(transport=httpx.MockTransport(upstream)) as http_client:
            yield http_client

    the_app.dependency_overrides[get_http_client] = transport
    try:
        res = client.post("/api/integrations/hevy/sync", headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["imported"] == 1
        assert calls == 2
    finally:
        the_app.dependency_overrides.pop(get_http_client, None)


def test_sync_returns_504_on_repeated_timeout_and_429_on_rate_limit(
    client, db, registered_user, auth_headers, monkeypatch
):
    """Upstream timeouts map to 504 and 429 rate limits map cleanly to 429 (not 500)."""
    from app.core.config import settings

    monkeypatch.setattr(settings, "HEVY_API_BASE", "https://hevy.test")
    monkeypatch.setattr("app.services.hevy_client.HevyClient.RETRY_BACKOFF_SECONDS", (0.0, 0.0))
    _make_hevy_connection(db, registered_user["user"]["id"])

    def always_timeout(request: httpx.Request):
        raise httpx.WriteTimeout("Persistent write stall", request=request)

    async def timeout_transport():
        async with httpx.AsyncClient(transport=httpx.MockTransport(always_timeout)) as http_client:
            yield http_client

    the_app.dependency_overrides[get_http_client] = timeout_transport
    try:
        res_timeout = client.post("/api/integrations/hevy/sync", headers=auth_headers)
        assert res_timeout.status_code == 504
        assert "timed out" in res_timeout.json()["detail"].lower()
    finally:
        the_app.dependency_overrides.pop(get_http_client, None)

    def rate_limited(request: httpx.Request):
        return httpx.Response(429, headers={"Retry-After": "45"})

    async def rate_limit_transport():
        async with httpx.AsyncClient(transport=httpx.MockTransport(rate_limited)) as http_client:
            yield http_client

    the_app.dependency_overrides[get_http_client] = rate_limit_transport
    try:
        res_rate = client.post("/api/integrations/hevy/sync", headers=auth_headers)
        assert res_rate.status_code == 429
        assert res_rate.headers.get("retry-after") == "45"
    finally:
        the_app.dependency_overrides.pop(get_http_client, None)
