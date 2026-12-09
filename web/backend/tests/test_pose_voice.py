import httpx


def test_pose_voice_requires_auth(client):
    response = client.post("/api/pose/voice", json={"text": "Keep your chest up"})

    assert response.status_code == 401


def test_pose_voice_uses_groq_and_returns_wav(client, auth_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-groq-key")
    monkeypatch.setattr(settings, "GROQ_TTS_MODEL", "test-tts-model")
    monkeypatch.setattr(settings, "GROQ_TTS_VOICE", "test-voice")
    request_data = {}

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            assert kwargs["timeout"] == 12.0

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def post(self, url, headers, json):
            request_data.update(url=url, headers=headers, json=json)
            return httpx.Response(
                200,
                content=b"wave-audio",
                request=httpx.Request("POST", url),
            )

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)

    response = client.post(
        "/api/pose/voice",
        headers=auth_headers,
        json={"text": "  Keep your chest up  "},
    )

    assert response.status_code == 200
    assert response.content == b"wave-audio"
    assert response.headers["content-type"] == "audio/wav"
    assert response.headers["cache-control"] == "no-store"
    assert request_data["url"] == "https://api.groq.com/openai/v1/audio/speech"
    assert request_data["headers"]["Authorization"] == "Bearer test-groq-key"
    assert request_data["json"] == {
        "model": "test-tts-model",
        "voice": "test-voice",
        "input": "Keep your chest up",
        "response_format": "wav",
    }


def test_pose_voice_rejects_long_input(client, auth_headers):
    response = client.post(
        "/api/pose/voice",
        headers=auth_headers,
        json={"text": "x" * 201},
    )

    assert response.status_code == 422


def test_pose_voice_logs_groq_error_without_exposing_key(client, auth_headers, monkeypatch, caplog):
    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-groq-key")

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_value, traceback):
            return None

        async def post(self, url, headers, json):
            return httpx.Response(
                400,
                json={"error": {"message": "Model access is unavailable"}},
                request=httpx.Request("POST", url),
            )

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)

    response = client.post(
        "/api/pose/voice",
        headers=auth_headers,
        json={"text": "Keep your chest up"},
    )

    assert response.status_code == 502
    assert "Groq pose TTS failed: status=400" in caplog.text
    assert "Model access is unavailable" in caplog.text
    assert "test-groq-key" not in caplog.text
