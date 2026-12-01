"""
Tests for POST /api/pose/review/set.
All model/API calls are mocked — no real network traffic.
"""

import base64
import json
import os
import sys
import types
from types import SimpleNamespace
from unittest.mock import AsyncMock

os.environ.setdefault("POSE_REVIEW_RATE_LIMIT", "1000/minute")

# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------

_VALID_REP = {
    "rep_number": 1,
    "min_angle": 95.0,
    "max_angle": 160.0,
    "faults": [],
    "cant_check_reasons": [],
    "status": "GOOD",
}

_VALID_PAYLOAD = {
    "exercise_key": "squat",
    "total_reps": 5,
    "good_reps": 4,
    "reps": [_VALID_REP],
}

_GROQ_RESPONSE_JSON = json.dumps(
    {
        "summary": "Good set.",
        "what_went_well": "Depth was solid.",
        "top_fix": "Watch your lean.",
        "next_set_goal": "10 reps same quality.",
        "confidence": "high",
    }
)

# ---------------------------------------------------------------------------
# 6.1 — Unauthenticated request → 401
# ---------------------------------------------------------------------------


def test_review_requires_auth(client):
    res = client.post(
        "/api/pose/review/set",
        json={
            "exercise_key": "squat",
            "total_reps": 5,
            "good_reps": 4,
            "reps": [
                {
                    "rep_number": 1,
                    "min_angle": 95.0,
                    "max_angle": 160.0,
                    "faults": [],
                    "cant_check_reasons": [],
                    "status": "GOOD",
                }
            ],
        },
    )
    assert res.status_code == 401


# ---------------------------------------------------------------------------
# 6.2 — Phase 1 happy path: mock Groq text → 200, schema matches SetReviewResponse
# ---------------------------------------------------------------------------


def test_groq_text_happy_path(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "GROQ_MODEL", "test-model")

    # Build a fake groq module with an AsyncGroq whose chat.completions.create
    # returns a valid JSON completion.
    fake_completion = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=_GROQ_RESPONSE_JSON))]
    )

    class FakeAsyncGroq:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(return_value=fake_completion))
            )

    fake_groq_module = types.ModuleType("groq")
    fake_groq_module.AsyncGroq = FakeAsyncGroq

    monkeypatch.setitem(sys.modules, "groq", fake_groq_module)

    # Reload the service module so it picks up the patched sys.modules entry
    # (the import inside the function will find our fake module).
    res = client.post("/api/pose/review/set", headers=auth_headers, json=_VALID_PAYLOAD)

    assert res.status_code == 200
    data = res.json()
    assert data["summary"] == "Good set."
    assert data["what_went_well"] == "Depth was solid."
    assert data["top_fix"] == "Watch your lean."
    assert data["next_set_goal"] == "10 reps same quality."
    assert data["confidence"] == "high"
    assert data["engine"] == "groq-text"


# ---------------------------------------------------------------------------
# 6.3 — total_reps=0 → 422
# ---------------------------------------------------------------------------


def test_total_reps_zero_is_422(client, auth_headers):
    payload = {**_VALID_PAYLOAD, "total_reps": 0}
    res = client.post("/api/pose/review/set", headers=auth_headers, json=payload)
    assert res.status_code == 422


# ---------------------------------------------------------------------------
# 6.4 — len(image_frames)=4 → 422
# ---------------------------------------------------------------------------


def test_four_image_frames_is_422(client, auth_headers):
    # Create 4 small valid base64 strings
    small_b64 = base64.b64encode(b"x" * 16).decode()
    payload = {
        **_VALID_PAYLOAD,
        "image_frames": [small_b64, small_b64, small_b64, small_b64],
        "image_consent": True,
    }
    res = client.post("/api/pose/review/set", headers=auth_headers, json=payload)
    assert res.status_code == 422


# ---------------------------------------------------------------------------
# 6.5 — image_consent=False with non-empty image_frames → 400
# ---------------------------------------------------------------------------


def test_frames_without_consent_is_400(client, auth_headers):
    small_b64 = base64.b64encode(b"x" * 16).decode()
    payload = {
        **_VALID_PAYLOAD,
        "image_frames": [small_b64],
        "image_consent": False,
    }
    res = client.post("/api/pose/review/set", headers=auth_headers, json=payload)
    assert res.status_code == 400


# ---------------------------------------------------------------------------
# Shared base payload for tests 6.6–6.12
# ---------------------------------------------------------------------------

_PHASE1_PAYLOAD = {
    "exercise_key": "squat",
    "total_reps": 5,
    "good_reps": 4,
    "reps": [
        {
            "rep_number": i,
            "min_angle": 95.0,
            "max_angle": 160.0,
            "faults": [],
            "cant_check_reasons": [],
            "status": "GOOD",
        }
        for i in range(1, 6)
    ],
}

# A small fake JPEG header (~103 bytes decoded, well under 500 KB)
_SMALL_FRAME = base64.b64encode(b"\xff\xd8\xff" + b"\x00" * 100).decode()


# ---------------------------------------------------------------------------
# 6.6 — Oversized frame (decoded > 500 KB) → 413
# ---------------------------------------------------------------------------


def test_oversized_frame_is_413(client, auth_headers):
    # 501 KB of raw bytes → base64-encode → oversized frame
    oversized_b64 = base64.b64encode(b"x" * (501 * 1024)).decode()
    payload = {
        **_PHASE1_PAYLOAD,
        "image_frames": [oversized_b64],
        "image_consent": True,
    }
    res = client.post("/api/pose/review/set", headers=auth_headers, json=payload)
    assert res.status_code == 413


# ---------------------------------------------------------------------------
# 6.7 — Both providers return invalid JSON → 200, engine="offline"
# ---------------------------------------------------------------------------


def test_invalid_json_from_providers_falls_back_to_offline(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "test-openai-key")

    bad_completion = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="not json"))])

    # Fake groq module
    class FakeAsyncGroq:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(return_value=bad_completion))
            )

    fake_groq = types.ModuleType("groq")
    fake_groq.AsyncGroq = FakeAsyncGroq
    monkeypatch.setitem(sys.modules, "groq", fake_groq)

    # Fake openai module
    class FakeAsyncOpenAI:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(return_value=bad_completion))
            )

    fake_openai = types.ModuleType("openai")
    fake_openai.AsyncOpenAI = FakeAsyncOpenAI
    monkeypatch.setitem(sys.modules, "openai", fake_openai)

    res = client.post("/api/pose/review/set", headers=auth_headers, json=_PHASE1_PAYLOAD)
    assert res.status_code == 200
    assert res.json()["engine"] == "offline"


# ---------------------------------------------------------------------------
# 6.8 — Groq raises, OpenAI succeeds → 200, engine="openai"
# ---------------------------------------------------------------------------


def test_groq_raises_openai_succeeds(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "test-openai-key")
    monkeypatch.setattr(settings, "OPENAI_MODEL", "test-openai-model")

    # Groq raises
    class FakeAsyncGroq:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(side_effect=RuntimeError("groq down")))
            )

    fake_groq = types.ModuleType("groq")
    fake_groq.AsyncGroq = FakeAsyncGroq
    monkeypatch.setitem(sys.modules, "groq", fake_groq)

    # OpenAI returns valid JSON
    valid_completion = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=_GROQ_RESPONSE_JSON))]
    )

    class FakeAsyncOpenAI:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(return_value=valid_completion))
            )

    fake_openai = types.ModuleType("openai")
    fake_openai.AsyncOpenAI = FakeAsyncOpenAI
    monkeypatch.setitem(sys.modules, "openai", fake_openai)

    res = client.post("/api/pose/review/set", headers=auth_headers, json=_PHASE1_PAYLOAD)
    assert res.status_code == 200
    assert res.json()["engine"] == "openai"


# ---------------------------------------------------------------------------
# 6.9 — Both providers raise → 200, engine="offline"
# ---------------------------------------------------------------------------


def test_both_providers_raise_falls_back_to_offline(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "test-openai-key")

    class FakeAsyncGroq:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(side_effect=RuntimeError("groq down")))
            )

    fake_groq = types.ModuleType("groq")
    fake_groq.AsyncGroq = FakeAsyncGroq
    monkeypatch.setitem(sys.modules, "groq", fake_groq)

    class FakeAsyncOpenAI:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(side_effect=RuntimeError("openai down")))
            )

    fake_openai = types.ModuleType("openai")
    fake_openai.AsyncOpenAI = FakeAsyncOpenAI
    monkeypatch.setitem(sys.modules, "openai", fake_openai)

    res = client.post("/api/pose/review/set", headers=auth_headers, json=_PHASE1_PAYLOAD)
    assert res.status_code == 200
    assert res.json()["engine"] == "offline"


# ---------------------------------------------------------------------------
# 6.10 — image_consent=False with empty image_frames → 200
# ---------------------------------------------------------------------------


def test_no_consent_no_frames_is_200(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "GROQ_MODEL", "test-model")

    valid_completion = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=_GROQ_RESPONSE_JSON))]
    )

    class FakeAsyncGroq:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(return_value=valid_completion))
            )

    fake_groq = types.ModuleType("groq")
    fake_groq.AsyncGroq = FakeAsyncGroq
    monkeypatch.setitem(sys.modules, "groq", fake_groq)

    # Phase 1 payload: no image_frames key → defaults to []
    payload = {**_PHASE1_PAYLOAD, "image_consent": False}
    res = client.post("/api/pose/review/set", headers=auth_headers, json=payload)
    assert res.status_code == 200


# ---------------------------------------------------------------------------
# 6.11 — Phase 2 vision happy path → 200, engine="groq-vision"
# ---------------------------------------------------------------------------


def test_vision_happy_path(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "GROQ_VISION_MODEL", "test-vision-model")

    valid_completion = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=_GROQ_RESPONSE_JSON))]
    )

    class FakeAsyncGroq:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(return_value=valid_completion))
            )

    fake_groq = types.ModuleType("groq")
    fake_groq.AsyncGroq = FakeAsyncGroq
    monkeypatch.setitem(sys.modules, "groq", fake_groq)

    payload = {
        **_PHASE1_PAYLOAD,
        "image_frames": [_SMALL_FRAME],
        "image_consent": True,
    }
    res = client.post("/api/pose/review/set", headers=auth_headers, json=payload)
    assert res.status_code == 200
    assert res.json()["engine"] == "groq-vision"


# ---------------------------------------------------------------------------
# 6.12 — Phase 2 vision raises → 200, engine != "groq-vision"
# ---------------------------------------------------------------------------


def test_vision_raises_falls_back(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "GROQ_VISION_MODEL", "test-vision-model")
    monkeypatch.setattr(settings, "OPENAI_API_KEY", "test-openai-key")
    monkeypatch.setattr(settings, "OPENAI_MODEL", "test-openai-model")

    # Groq vision raises
    class FakeAsyncGroq:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(side_effect=RuntimeError("vision fail")))
            )

    fake_groq = types.ModuleType("groq")
    fake_groq.AsyncGroq = FakeAsyncGroq
    monkeypatch.setitem(sys.modules, "groq", fake_groq)

    # OpenAI text fallback returns valid JSON
    valid_completion = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=_GROQ_RESPONSE_JSON))]
    )

    class FakeAsyncOpenAI:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(
                completions=SimpleNamespace(create=AsyncMock(return_value=valid_completion))
            )

    fake_openai = types.ModuleType("openai")
    fake_openai.AsyncOpenAI = FakeAsyncOpenAI
    monkeypatch.setitem(sys.modules, "openai", fake_openai)

    payload = {
        **_PHASE1_PAYLOAD,
        "image_frames": [_SMALL_FRAME],
        "image_consent": True,
    }
    res = client.post("/api/pose/review/set", headers=auth_headers, json=payload)
    assert res.status_code == 200
    assert res.json()["engine"] != "groq-vision"
