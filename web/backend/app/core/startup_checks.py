"""Configuration validation shared by API startup and deployment smoke checks.

Keeping the rules here means a smoke test can never disagree with what the
application enforces at startup.
"""

from sqlalchemy.engine import make_url

PLACEHOLDER_SECRET_PREFIXES = (
    "change-me-in-production-use-long-random-string-here",
    "dev-secret-key-change-in-production-use-64-chars",
    "CHANGE_ME",
)

MIN_PRODUCTION_SECRET_LENGTH = 64


def secret_key_is_placeholder(secret_key: str) -> bool:
    """True when SECRET_KEY is a sample value or too short to be trusted."""
    return (
        secret_key.startswith(PLACEHOLDER_SECRET_PREFIXES) or len(secret_key) < MIN_PRODUCTION_SECRET_LENGTH
    )


def validate_database_url(database_url: str) -> None:
    """Reject anything that is not SSL-enabled Supabase PostgreSQL."""
    try:
        url = make_url(database_url)
    except Exception:
        raise RuntimeError("DATABASE_URL must be a valid Supabase PostgreSQL URI") from None

    hostname = (url.host or "").lower()
    is_supabase_host = hostname.endswith(".supabase.co") or hostname.endswith(".pooler.supabase.com")
    sslmode = url.query.get("sslmode")
    if (
        not url.drivername.startswith("postgresql")
        or not is_supabase_host
        or sslmode not in {"require", "verify-ca", "verify-full"}
    ):
        raise RuntimeError("DATABASE_URL must use Supabase PostgreSQL with SSL enabled")
