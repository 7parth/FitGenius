"""
Async HTTP client for the Hevy REST API.

Only GET endpoints are supported (read-only). No write operations.
All calls use Bearer token authentication.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncGenerator
from typing import Any

import httpx

from app.core.config import settings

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

    TIMEOUT = httpx.Timeout(connect=10.0, read=30.0, write=30.0, pool=10.0)
    LIMITS = httpx.Limits(max_connections=10, max_keepalive_connections=5, keepalive_expiry=15.0)
    MAX_RETRIES = 3
    RETRY_BACKOFF_SECONDS = (0.35, 0.85)
    # Keep per-request backoff bounded; surface longer rate-limit waits to callers cleanly.
    MAX_INLINE_RATE_LIMIT_WAIT_SECONDS = 5

    def __init__(self, access_token: str, client: httpx.AsyncClient | None = None) -> None:
        self._token = access_token
        self._owned = client is None
        self._client = client or httpx.AsyncClient(timeout=self.TIMEOUT, limits=self.LIMITS)

    async def __aenter__(self) -> HevyClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        if self._owned:
            await self._client.aclose()

    async def _get(self, path: str, **kwargs: Any) -> dict[str, Any]:
        """Perform a GET request with retries on transient timeouts, transport resets, and 5xx."""
        url = f"{settings.HEVY_API_BASE.rstrip('/')}{path}"
        last_status = 0

        for attempt in range(self.MAX_RETRIES):
            headers = {"Authorization": f"Bearer {self._token}"}
            if attempt > 0:
                # Force a fresh socket on retry in case a pooled keep-alive connection stalled.
                headers["Connection"] = "close"

            try:
                resp = await self._client.get(url, headers=headers, **kwargs)
            except httpx.TimeoutException as exc:
                if attempt < self.MAX_RETRIES - 1:
                    delay = self.RETRY_BACKOFF_SECONDS[min(attempt, len(self.RETRY_BACKOFF_SECONDS) - 1)]
                    logger.warning(
                        "Hevy timeout (%s) on %s (attempt %d/%d), retrying in %.2fs",
                        type(exc).__name__,
                        path,
                        attempt + 1,
                        self.MAX_RETRIES,
                        delay,
                    )
                    await asyncio.sleep(delay)
                    continue
                raise HevyAPIError(0, "Request timed out") from exc
            except httpx.TransportError as exc:
                if attempt < self.MAX_RETRIES - 1:
                    delay = self.RETRY_BACKOFF_SECONDS[min(attempt, len(self.RETRY_BACKOFF_SECONDS) - 1)]
                    logger.warning(
                        "Hevy transport error (%s) on %s (attempt %d/%d), retrying in %.2fs",
                        type(exc).__name__,
                        path,
                        attempt + 1,
                        self.MAX_RETRIES,
                        delay,
                    )
                    await asyncio.sleep(delay)
                    continue
                raise HevyAPIError(0, f"Network error: {type(exc).__name__}") from exc

            last_status = resp.status_code
            if resp.status_code == 401:
                raise HevyAuthError("Access token rejected by Hevy")
            if resp.status_code == 429:
                retry_after_raw = resp.headers.get("Retry-After", "60")
                try:
                    retry_after = max(1, int(retry_after_raw))
                except ValueError:
                    retry_after = 60
                if attempt < self.MAX_RETRIES - 1 and retry_after <= self.MAX_INLINE_RATE_LIMIT_WAIT_SECONDS:
                    logger.warning("Hevy 429 on %s, retrying after %ds", path, retry_after)
                    await asyncio.sleep(retry_after)
                    continue
                raise HevyRateLimitError(retry_after)
            if resp.status_code >= 500 and attempt < self.MAX_RETRIES - 1:
                delay = self.RETRY_BACKOFF_SECONDS[min(attempt, len(self.RETRY_BACKOFF_SECONDS) - 1)]
                logger.warning("Hevy %d on %s, retrying in %.2fs", resp.status_code, path, delay)
                await asyncio.sleep(delay)
                continue
            if not resp.is_success:
                raise HevyAPIError(resp.status_code, resp.text[:200])
            return resp.json()

        raise HevyAPIError(last_status, "Request failed after retries")

    async def get_profile(self) -> dict[str, Any]:
        """GET /v1/user/info — returns the authenticated user's profile."""
        return await self._get("/v1/user/info")

    async def get_workouts_page(self, page: int = 1, page_size: int = 10) -> dict[str, Any]:
        """GET /v1/workouts — returns {page, page_count, workouts: [...]}."""
        return await self._get("/v1/workouts", params={"page": page, "pageSize": page_size})

    async def fetch_all_workouts(
        self,
        page_size: int = 10,
        max_concurrency: int = 3,
    ) -> list[dict[str, Any]]:
        """
        Fetch every workout page cleanly using bounded async concurrency.

        Fetches page 1 first to learn `page_count`, then retrieves pages `2..page_count`
        concurrently without blocking DB operations in between.
        """
        first_page = await self.get_workouts_page(page=1, page_size=page_size)
        first_workouts = list(first_page.get("workouts", []))
        if not first_workouts:
            return []

        raw_page_count = first_page.get("page_count", 1) or 1
        total_pages = max(1, int(raw_page_count))
        if total_pages == 1:
            return first_workouts

        semaphore = asyncio.Semaphore(max(1, max_concurrency))

        async def _fetch_page(page_num: int) -> list[dict[str, Any]]:
            async with semaphore:
                data = await self.get_workouts_page(page=page_num, page_size=page_size)
                return list(data.get("workouts", []))

        remaining_pages = await asyncio.gather(
            *(_fetch_page(p) for p in range(2, total_pages + 1))
        )

        all_workouts = first_workouts
        for chunk in remaining_pages:
            all_workouts.extend(chunk)
        return all_workouts

    async def iter_all_workouts(self, page_size: int = 10) -> AsyncGenerator[dict[str, Any], None]:
        """Async generator yielding every workout dict, paginating automatically."""
        for workout in await self.fetch_all_workouts(page_size=page_size):
            yield workout
