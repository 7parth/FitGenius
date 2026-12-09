"""
Hevy token encryption and auto-refresh manager.

Tokens are encrypted with Fernet (symmetric, authenticated encryption).
The key is loaded from settings.HEVY_ENCRYPTION_KEY.

get_valid_token uses a per-user asyncio.Lock to ensure only one refresh
call is made when multiple coroutines race on an expiring token.
"""

from __future__ import annotations

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from functools import lru_cache

import httpx
from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.hevy import HevyConnection
from app.services.hevy_client import HevyAuthError

logger = logging.getLogger("fitgenius.hevy.tokens")

# Per-user asyncio locks (keyed by user_id)
_refresh_locks: dict[str, asyncio.Lock] = {}
_locks_mutex = asyncio.Lock()


@lru_cache(maxsize=1)
def _fernet() -> Fernet:
    key = settings.HEVY_ENCRYPTION_KEY
    if not key:
        raise ValueError("HEVY_ENCRYPTION_KEY is not configured")
    return Fernet(key.encode())


def token_encryption_configured() -> bool:
    try:
        _fernet()
    except ValueError:
        return False
    return True


def encrypt_token(plaintext: str) -> str:
    """Encrypt a token string; returns URL-safe base64 ciphertext."""
    return _fernet().encrypt(plaintext.encode()).decode()


def decrypt_token(ciphertext: str) -> str:
    """Decrypt a ciphertext string; raises ValueError on failure."""
    try:
        return _fernet().decrypt(ciphertext.encode()).decode()
    except InvalidToken as exc:
        raise ValueError("Token decryption failed") from exc


async def _get_user_lock(user_id: str) -> asyncio.Lock:
    async with _locks_mutex:
        if user_id not in _refresh_locks:
            _refresh_locks[user_id] = asyncio.Lock()
        return _refresh_locks[user_id]


async def get_valid_token(
    user_id: str,
    db: Session,
    http_client: httpx.AsyncClient | None = None,
    conn: HevyConnection | None = None,
) -> str:
    """
    Return a valid Hevy access token for the user.

    - If the token does not expire within 60 seconds, return it immediately.
    - Otherwise acquire a per-user lock and re-check (double-checked locking)
      before hitting the Hevy token endpoint.
    - Rotates both access and refresh tokens atomically on success.
    - Raises ValueError if the user has no Hevy connection.
    - Raises RuntimeError if the refresh call fails.
    """
    if conn is None:
        conn = db.query(HevyConnection).filter(HevyConnection.user_id == user_id).first()
    if conn is None:
        raise ValueError(f"No Hevy connection for user {user_id}")

    threshold = datetime.now(UTC) + timedelta(seconds=60)
    if conn.token_expires_at and conn.token_expires_at.replace(tzinfo=UTC) > threshold:
        return decrypt_token(conn.encrypted_access_token)

    # Token is expiring — acquire per-user lock
    lock = await _get_user_lock(user_id)
    async with lock:
        # Re-read after acquiring the lock (another coroutine may have refreshed)
        db.refresh(conn)
        threshold = datetime.now(UTC) + timedelta(seconds=60)
        if conn.token_expires_at and conn.token_expires_at.replace(tzinfo=UTC) > threshold:
            return decrypt_token(conn.encrypted_access_token)

        if not conn.encrypted_refresh_token:
            raise RuntimeError("No refresh token available; user must reconnect")

        refresh_token = decrypt_token(conn.encrypted_refresh_token)
        await _do_refresh(conn, refresh_token, db, http_client)

    return decrypt_token(conn.encrypted_access_token)


async def _do_refresh(
    conn: HevyConnection,
    refresh_token: str,
    db: Session,
    http_client: httpx.AsyncClient | None,
) -> None:
    """Call Hevy token endpoint with grant_type=refresh_token and persist results."""
    client = http_client or httpx.AsyncClient(timeout=10.0)
    owned = http_client is None
    try:
        resp = await client.post(
            settings.HEVY_TOKEN_URL,
            data={
                "grant_type": "refresh_token",
                "refresh_token": refresh_token,
                "client_id": settings.HEVY_CLIENT_ID,
                "client_secret": settings.HEVY_CLIENT_SECRET,
            },
        )
        if not resp.is_success:
            raise RuntimeError(f"Token refresh failed: HTTP {resp.status_code}")
        body = resp.json()
        access_token = body.get("access_token")
        new_refresh = body.get("refresh_token")
        expires_in = body.get("expires_in", 3600)
        if not access_token:
            raise RuntimeError("Token refresh returned no access_token")

        conn.encrypted_access_token = encrypt_token(access_token)
        if new_refresh:
            conn.encrypted_refresh_token = encrypt_token(new_refresh)
        conn.token_expires_at = datetime.now(UTC) + timedelta(seconds=int(expires_in))
        db.commit()
        db.refresh(conn)
    except HevyAuthError:
        raise RuntimeError("Hevy rejected the refresh token; user must reconnect") from None
    finally:
        if owned:
            await client.aclose()
