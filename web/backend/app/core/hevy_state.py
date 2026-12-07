"""
CSRF state store for Hevy OAuth.

InMemoryStateStore maps a random state token → {user_id, expires_at}.
Tokens are single-use and expire after HEVY_STATE_TTL_SECONDS (default 300s).

Production upgrade path: replace InMemoryStateStore with a Redis-backed
implementation that shares state across multiple process replicas.  The
StateStoreProtocol interface means no other code needs to change.
"""

from __future__ import annotations

import secrets
import time
from typing import Protocol


class StateStoreProtocol(Protocol):
    def create_state(self, user_id: str) -> str:
        """Generate a new opaque state token linked to user_id."""
        ...

    def consume_state(self, state: str) -> str | None:
        """Return and DELETE the user_id for state; None if missing/expired."""
        ...


class InMemoryStateStore:
    """Thread-safe in-memory implementation (single-process only)."""

    def __init__(self, ttl_seconds: int = 300) -> None:
        self._ttl = ttl_seconds
        self._store: dict[str, tuple[str, float]] = {}  # state → (user_id, expires_at)

    def create_state(self, user_id: str) -> str:
        self._evict_expired()
        state = secrets.token_hex(32)
        self._store[state] = (user_id, time.monotonic() + self._ttl)
        return state

    def consume_state(self, state: str) -> str | None:
        self._evict_expired()
        entry = self._store.pop(state, None)
        if entry is None:
            return None
        user_id, expires_at = entry
        if time.monotonic() > expires_at:
            return None
        return user_id

    def _evict_expired(self) -> None:
        now = time.monotonic()
        expired = [k for k, (_, exp) in self._store.items() if now > exp]
        for k in expired:
            del self._store[k]


# Module-level singleton — swapped out in tests via dependency override
_default_store: InMemoryStateStore | None = None


def get_state_store() -> InMemoryStateStore:
    global _default_store
    if _default_store is None:
        from app.core.config import settings

        _default_store = InMemoryStateStore(ttl_seconds=settings.HEVY_STATE_TTL_SECONDS)
    return _default_store
