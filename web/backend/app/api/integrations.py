"""
Hevy OAuth 2.0 integration endpoints.

Routes:
  GET  /hevy/connect     — generate authorization URL (JWT required)
  GET  /hevy/callback    — exchange code for tokens, upsert row (no JWT — browser redirect)
  GET  /hevy/status      — return connection status (JWT required)
  POST /hevy/disconnect  — delete connection row (JWT required)
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Annotated
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.core.hevy_state import InMemoryStateStore, get_state_store
from app.models.hevy import HevyConnection
from app.services.hevy_client import HevyAPIError, HevyAuthError, HevyClient, HevyRateLimitError
from app.services.hevy_sync_service import sync_hevy_workouts
from app.services.hevy_token_manager import encrypt_token, token_encryption_configured

router = APIRouter()


# ---------------------------------------------------------------------------
# Pydantic response schemas
# ---------------------------------------------------------------------------


class HevyConnectResponse(BaseModel):
    authorization_url: str


class HevyStatusResponse(BaseModel):
    connected: bool
    hevy_username: str | None = None
    profile_pic_url: str | None = None
    connected_at: str | None = None
    scope: str | None = None
    token_expires_at: str | None = None


# ---------------------------------------------------------------------------
# HTTP client dependency (overridable in tests)
# ---------------------------------------------------------------------------


async def get_http_client() -> httpx.AsyncClient:
    async with httpx.AsyncClient(
        timeout=httpx.Timeout(connect=10.0, read=30.0, write=30.0, pool=10.0),
        limits=httpx.Limits(max_connections=10, max_keepalive_connections=5, keepalive_expiry=15.0),
    ) as client:
        yield client


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.get("/hevy/connect", response_model=HevyConnectResponse)
async def hevy_connect(
    current_user=Depends(get_current_active_user),
    db: Session = Depends(get_db),
    state_store: Annotated[InMemoryStateStore, Depends(get_state_store)] = None,
):
    """Return a Hevy authorization URL with a one-time state token. 409 if already connected."""
    existing = db.query(HevyConnection).filter(HevyConnection.user_id == current_user.id).first()
    if existing:
        raise HTTPException(status_code=409, detail="Hevy account already connected")

    if not token_encryption_configured():
        raise HTTPException(status_code=503, detail="Hevy token encryption is not configured correctly.")

    state_token = state_store.create_state(current_user.id)

    params = urlencode(
        {
            "response_type": "code",
            "client_id": settings.HEVY_CLIENT_ID,
            "redirect_uri": settings.HEVY_REDIRECT_URI,
            "scope": "read-workout read-routine read-exercise read-body-measurement read-profile",
            "state": state_token,
        }
    )
    authorization_url = f"{settings.HEVY_AUTHORIZE_URL}?{params}"
    return HevyConnectResponse(authorization_url=authorization_url)


@router.get("/hevy/callback")
async def hevy_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
    state_store: Annotated[InMemoryStateStore, Depends(get_state_store)] = None,
    http_client: httpx.AsyncClient = Depends(get_http_client),
):
    """
    Browser redirect from Hevy after the user grants (or denies) authorization.
    No JWT required — the user identity is recovered from the state token.
    """
    base_url = f"{settings.FRONTEND_URL}/settings/integrations"

    # User denied access on Hevy's side
    if error:
        return RedirectResponse(url=f"{base_url}?hevy=error&reason=denied")

    # Validate state token
    if not state:
        return RedirectResponse(url=f"{base_url}?hevy=error&reason=invalid_state")

    user_id = state_store.consume_state(state)
    if user_id is None:
        return RedirectResponse(url=f"{base_url}?hevy=error&reason=invalid_state")

    if not token_encryption_configured():
        return RedirectResponse(url=f"{base_url}?hevy=error&reason=Hevy+token+encryption+is+misconfigured")

    # Exchange authorization code for tokens
    token_resp = await http_client.post(
        settings.HEVY_TOKEN_URL,
        data={
            "grant_type": "authorization_code",
            "code": code,
            "client_id": settings.HEVY_CLIENT_ID,
            "client_secret": settings.HEVY_CLIENT_SECRET,
            "redirect_uri": settings.HEVY_REDIRECT_URI,
        },
    )
    if not token_resp.is_success:
        return RedirectResponse(url=f"{base_url}?hevy=error&reason=token_exchange_failed")

    token_data = token_resp.json()
    access_token: str = token_data["access_token"]
    refresh_token: str = token_data.get("refresh_token", "")
    expires_in: int = token_data.get("expires_in", 3600)
    token_expires_at = datetime.now(UTC) + timedelta(seconds=int(expires_in))

    # Fetch Hevy profile (best-effort — failure is non-fatal)
    hevy_user_id = "unknown"
    hevy_username: str | None = "Unknown"
    profile_pic_url: str | None = None

    try:
        hevy_client = HevyClient(access_token=access_token, client=http_client)
        profile = await hevy_client.get_profile()
        hevy_user_id = str(profile.get("id") or profile.get("user_id") or "unknown")
        hevy_username = profile.get("username") or profile.get("display_name")
        profile_pic_url = profile.get("profile_pic_url") or profile.get("profile_picture_url")
    except Exception:
        # Non-fatal — continue with fallback values
        hevy_user_id = "unknown"
        hevy_username = "Unknown"
        profile_pic_url = None

    # Encrypt tokens for storage
    encrypted_access = encrypt_token(access_token)
    encrypted_refresh = encrypt_token(refresh_token) if refresh_token else ""

    # Upsert HevyConnection row
    conn = db.query(HevyConnection).filter(HevyConnection.user_id == user_id).first()
    if conn is not None:
        # Update existing row
        conn.hevy_user_id = hevy_user_id
        conn.hevy_username = hevy_username
        conn.profile_pic_url = profile_pic_url
        conn.encrypted_access_token = encrypted_access
        conn.encrypted_refresh_token = encrypted_refresh
        conn.token_expires_at = token_expires_at
        conn.scope = "read-workout read-routine read-exercise read-body-measurement read-profile"
        conn.connected_at = datetime.now(UTC)
    else:
        # Insert new row
        conn = HevyConnection(
            user_id=user_id,
            hevy_user_id=hevy_user_id,
            hevy_username=hevy_username,
            profile_pic_url=profile_pic_url,
            encrypted_access_token=encrypted_access,
            encrypted_refresh_token=encrypted_refresh,
            token_expires_at=token_expires_at,
            scope="read-workout read-routine read-exercise read-body-measurement read-profile",
            connected_at=datetime.now(UTC),
        )
        db.add(conn)

    db.commit()
    return RedirectResponse(url=f"{base_url}?hevy=connected")


@router.get("/hevy/status", response_model=HevyStatusResponse)
async def hevy_status(
    current_user=Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Return connection status for the current user. Never exposes token fields."""
    conn = db.query(HevyConnection).filter(HevyConnection.user_id == current_user.id).first()
    if conn is None:
        return HevyStatusResponse(connected=False)

    return HevyStatusResponse(
        connected=True,
        hevy_username=conn.hevy_username,
        profile_pic_url=conn.profile_pic_url,
        connected_at=conn.connected_at.isoformat() if conn.connected_at else None,
        scope=conn.scope,
        token_expires_at=(conn.token_expires_at.isoformat() if conn.token_expires_at else None),
    )


@router.post("/hevy/disconnect")
async def hevy_disconnect(
    current_user=Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Delete the HevyConnection row for the current user."""
    conn = db.query(HevyConnection).filter(HevyConnection.user_id == current_user.id).first()
    if conn is None:
        raise HTTPException(status_code=404, detail="No Hevy connection found")

    db.delete(conn)
    db.commit()
    return {"disconnected": True}


class HevySyncResponse(BaseModel):
    imported: int
    skipped: int
    errors: int
    message: str


@router.post("/hevy/sync", response_model=HevySyncResponse)
async def hevy_sync(
    current_user=Depends(get_current_active_user),
    db: Session = Depends(get_db),
    http_client: httpx.AsyncClient = Depends(get_http_client),
):
    """Import all Hevy workouts into FitGenius. Idempotent — already-imported workouts are skipped."""
    conn = db.query(HevyConnection).filter(HevyConnection.user_id == current_user.id).first()
    if not conn:
        raise HTTPException(status_code=404, detail="Hevy account not connected")

    try:
        result = await sync_hevy_workouts(
            user_id=current_user.id,
            db=db,
            http_client=http_client,
            conn=conn,
        )
    except HevyAuthError as exc:
        raise HTTPException(
            status_code=401,
            detail="Hevy authorization expired or revoked. Please reconnect Hevy.",
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    except HevyRateLimitError as exc:
        raise HTTPException(
            status_code=429,
            detail=f"Hevy rate limit reached. Please retry after {exc.retry_after}s.",
            headers={"Retry-After": str(exc.retry_after)},
        ) from exc
    except HevyAPIError as exc:
        status_code = 504 if exc.status_code == 0 else 502
        raise HTTPException(
            status_code=status_code,
            detail=f"Unable to reach Hevy API cleanly ({exc}). Please try again.",
        ) from exc

    msg = f"Sync complete: {result['imported']} imported, {result['skipped']} already synced"
    if result["errors"]:
        msg += f", {result['errors']} errors"
    return HevySyncResponse(**result, message=msg)
