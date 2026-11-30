#!/usr/bin/env python3
"""Post-deployment smoke check for the FitGenius web stack.

Verifies the deployed API, Supabase connectivity, the Alembic revision, production
security settings, and the API base URL baked into the built frontend bundle:

    cd web/backend
    python scripts/deploy_smoke.py \
        --api-url https://fitgenius.example/api \
        --frontend-dist ../frontend/dist

Exit status is 0 only when every check passes; warnings do not fail the run.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from urllib.parse import urlparse

import httpx
from sqlalchemy import create_engine, text

from alembic.config import Config
from alembic.script import ScriptDirectory

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import settings
from app.core.startup_checks import secret_key_is_placeholder, validate_database_url


class Results:
    def __init__(self) -> None:
        self.failures: list[str] = []
        self.warnings: list[str] = []

    def ok(self, name: str, detail: str = "") -> None:
        print(f"PASS  {name}" + (f" — {detail}" if detail else ""))

    def warn(self, name: str, detail: str) -> None:
        self.warnings.append(f"{name}: {detail}")
        print(f"WARN  {name} — {detail}")

    def fail(self, name: str, detail: str) -> None:
        self.failures.append(f"{name}: {detail}")
        print(f"FAIL  {name} — {detail}")


def check_settings(results: Results) -> None:
    if secret_key_is_placeholder(settings.SECRET_KEY):
        message = "SECRET_KEY is a placeholder or shorter than 64 characters"
        if settings.ENVIRONMENT == "production":
            results.fail("settings.secret_key", message)
        else:
            results.warn("settings.secret_key", message)
    else:
        results.ok("settings.secret_key")

    try:
        validate_database_url(settings.DATABASE_URL)
        results.ok("settings.database_url", "Supabase PostgreSQL with SSL")
    except RuntimeError as exc:
        results.fail("settings.database_url", str(exc))

    if settings.ENVIRONMENT == "production":
        origins = settings.allowed_origins_list
        insecure = [o for o in origins if not o.startswith("https://")]
        wildcard = [o for o in origins if o.strip() == "*"]
        if insecure or wildcard:
            results.fail(
                "settings.cors",
                f"production CORS must be explicit HTTPS origins, got {origins}",
            )
        else:
            results.ok("settings.cors", ", ".join(origins))
    else:
        results.warn("settings.cors", f"not production (ENVIRONMENT={settings.ENVIRONMENT})")


def check_database(results: Results) -> None:
    try:
        engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            applied = conn.scalar(text("SELECT version_num FROM alembic_version"))
        engine.dispose()
        results.ok("database.connectivity", f"alembic revision {applied}")
    except Exception as exc:  # noqa: BLE001 - surfaced as a check failure
        results.fail("database.connectivity", str(exc)[:200])
        return

    try:
        config = Config(str(BACKEND_ROOT / "alembic.ini"))
        config.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
        head = ScriptDirectory.from_config(config).get_current_head()
    except Exception as exc:  # noqa: BLE001 - surfaced as a check failure
        results.fail("database.alembic_head", f"cannot read migration scripts: {exc}")
        return

    if applied == head:
        results.ok("database.alembic_head", head)
    else:
        results.fail("database.alembic_head", f"database at {applied}, scripts at {head}")


def check_api(results: Results, api_url: str) -> None:
    health_url = f"{api_url.rstrip('/')}/health"
    try:
        response = httpx.get(health_url, timeout=10.0)
    except httpx.HTTPError as exc:
        results.fail("api.health", f"{health_url} unreachable: {exc}")
        return

    if response.status_code != 200:
        results.fail("api.health", f"{health_url} returned {response.status_code}")
        return

    payload = response.json()
    database = payload.get("checks", {}).get("database")
    if payload.get("status") != "ok" or database != "ok":
        results.fail("api.health", f"status={payload.get('status')} database={database}")
        return

    results.ok(
        "api.health",
        f"version {payload.get('version')} (X-Request-ID {response.headers.get('X-Request-ID', 'n/a')})",
    )

    if response.headers.get("X-Frame-Options") != "DENY":
        results.warn("api.security_headers", "X-Frame-Options is not DENY")


def check_frontend_bundle(results: Results, dist: Path, api_url: str) -> None:
    if not dist.is_dir():
        results.warn("frontend.bundle", f"{dist} does not exist — skipped")
        return

    bundles = sorted(dist.glob("assets/*.js"))
    if not bundles:
        results.fail("frontend.bundle", f"no JavaScript assets under {dist / 'assets'}")
        return

    expected_base = urlparse(api_url).path.rstrip("/") or "/api"
    leaked: list[str] = []
    has_expected_base = False
    for bundle in bundles:
        content = bundle.read_text(encoding="utf-8", errors="replace")
        if "localhost:8000" in content or "127.0.0.1:8000" in content:
            leaked.append(bundle.name)
        if expected_base in content:
            has_expected_base = True

    if leaked:
        results.fail(
            "frontend.api_url",
            f"built bundle points at a local API host in {', '.join(leaked[:3])}",
        )
    elif has_expected_base:
        results.ok("frontend.api_url", expected_base)
    else:
        results.warn(
            "frontend.api_url",
            f"'{expected_base}' not found in the bundle; it falls back to the same-origin default",
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="FitGenius post-deployment smoke check")
    parser.add_argument(
        "--api-url",
        default="http://localhost:8000/api",
        help="Public API base URL, including the /api prefix",
    )
    parser.add_argument(
        "--frontend-dist",
        default=str(BACKEND_ROOT.parent / "frontend" / "dist"),
        help="Built frontend directory to inspect",
    )
    parser.add_argument(
        "--skip-api",
        action="store_true",
        help="Only check configuration, database, and bundle (no HTTP call)",
    )
    args = parser.parse_args()

    results = Results()
    check_settings(results)
    check_database(results)
    if not args.skip_api:
        check_api(results, args.api_url)
    check_frontend_bundle(results, Path(args.frontend_dist), args.api_url)

    print()
    print(f"{len(results.failures)} failure(s), {len(results.warnings)} warning(s)")
    return 1 if results.failures else 0


if __name__ == "__main__":
    sys.exit(main())
