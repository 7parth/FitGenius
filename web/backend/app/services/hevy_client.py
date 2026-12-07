"""
Async HTTP client for the Hevy REST API.

Only GET endpoints are supported (read-only). No write operations.
All calls use Bearer token authentication.
"""

from __future__ import annotations

import logging
from collections.abc import AsyncGenerator
from typing import Any

import httpx

logger = logging.getLogger("fitgenius.hevy")


class HevyAuthError(Exception):
    """Raised when Hevy returns 401 — token is invalid or revoked."""


class HevyRateLimitError(Exception):
    """Raised when Hevy returns 429."""

    def __init__(self, retry_after: int = 60) -> None:
        self.retry_after = retry_after
        super().__init__(f"Rate limited; retry after {retry_after}s")


class HevyAPIError(Exception):
    """Raised on 5xx or unexpected errors."""

    def __init__(self, status_code: int, detail: str = "") -> None:
        self.status_code = status_code
        super().__init__(f"Hevy API error {status_code}: {detail}")


class HevyClient:
    """Reusable async Hevy API client. Inject a custom httpx.AsyncClient for testing."""

    BASE_URL = "https://api.hevyapp.com"
    TIMEOUT = httpx.Timeout(10.0)

    def __init__(self, access_token: str, client: httpx.AsyncClient | None = None) -> None:
        self._token = access_token
        self._owned = client is None
        self._client = client or httpx.AsyncClient(
            base_url=self.BASE_URL,
            timeout=self.TIMEOUT,
            headers={"Authorization": f"Bearer {access_token}"},
        )

    async def __aenter__(self) -> HevyClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        if self._owned:
            await self._client.aclose()

    async def _get(self, path: str, **kwargs: Any) -> dict[str, Any]:
        """Perform a GET request with one retry on 5xx."""
        for attempt in range(2):
            try:
                resp = await self._client.get(path, **kwargs)
            except httpx.TimeoutException as exc:
                raise HevyAPIError(0, "Request timed out") from exc

            if resp.status_code == 401:
                raise HevyAuthError("Access token rejected by Hevy")
            if resp.status_code == 429:
                retry_after = int(resp.headers.get("Retry-After", "60"))
                raise HevyRateLimitError(retry_after)
            if resp.status_code >= 500 and attempt == 0:
                logger.warning("Hevy 5xx on %s, retrying once", path)
                continue
            if not resp.is_success:
                raise HevyAPIError(resp.status_code, resp.text[:200])
            return resp.json()
        raise HevyAPIError(resp.status_code, "5xx after retry")  # type: ignore[reportPossiblyUnbound]

    async def get_profile(self) -> dict[str, Any]:
        """GET /v1/user/profile — returns the authenticated user's profile."""
        return await self._get("/v1/user/profile")

    async def get_workouts_page(self, page: int = 1, page_size: int = 10) -> dict[str, Any]:
        """GET /v1/workouts — returns {page, page_count, workouts: [...]}."""
        return await self._get("/v1/workouts", params={"page": page, "pageSize": page_size})

    async def iter_all_workouts(self, page_size: int = 10) -> AsyncGenerator[dict[str, Any], None]:
        """Async generator yielding every workout dict, paginating automatically."""
        page = 1
        while True:
            data = await self.get_workouts_page(page=page, page_size=page_size)
            workouts = data.get("workouts", [])
            for w in workouts:
                yield w
            if not workouts or page >= data.get("page_count", 1):
                break
            page += 1
