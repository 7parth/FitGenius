import base64
import hashlib
import json
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import bcrypt
from jose import JWTError, jwt

from .config import settings


def _prehash(password: str) -> bytes:
    """
    SHA-256 hash → base64 encode before bcrypt.
    Safely handles passwords longer than bcrypt's 72-byte limit.
    """
    digest = hashlib.sha256(password.encode("utf-8")).digest()
    return base64.b64encode(digest)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_prehash(password), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(_prehash(plain), hashed.encode("utf-8"))


def create_access_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(UTC) + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "type": "access", "jti": uuid.uuid4().hex})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(data: dict[str, Any]) -> str:
    to_encode = data.copy()
    expire = datetime.now(UTC) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh", "jti": uuid.uuid4().hex})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict[str, Any]:
    """Decode and verify a JWT token. Returns payload or raises JWTError."""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])


def hash_token(token: str) -> str:
    """Return a one-way digest for storing token revocation state."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def is_valid_password(password: str) -> tuple[bool, str]:
    """Returns (valid, error_message)."""
    if len(password) < 8:
        return False, "Password must be at least 8 characters"
    if not any(c.isalpha() for c in password):
        return False, "Password must contain at least one letter"
    if not any(c.isdigit() for c in password):
        return False, "Password must contain at least one number"
    return True, ""


def verified_access_subject(token: str) -> str:
    """Resolve a web session or a pinned Supabase issuer to the existing user primary key."""
    issuer = settings.SUPABASE_AUTH_ISSUER
    if issuer and jwt.get_unverified_claims(token).get("iss") == issuer:
        header = jwt.get_unverified_header(token)
        algorithm = header.get("alg")
        if algorithm not in ("RS256", "ES256") or not header.get("kid"):
            raise JWTError("Unsupported signing key")
        keys = json.loads(settings.SUPABASE_AUTH_PUBLIC_JWKS or '{"keys":[]}')
        key = next(
            (
                item
                for item in keys["keys"]
                if item.get("kid") == header["kid"]
                and item.get("kty") == {"RS256": "RSA", "ES256": "EC"}[algorithm]
            ),
            None,
        )
        if not key:
            raise JWTError("Unknown signing key")
        claims = jwt.decode(
            token,
            key,
            algorithms=[algorithm],
            issuer=issuer,
            audience="authenticated",
            options={"require_exp": True, "require_aud": True, "require_sub": True},
        )
        if claims.get("role") != "authenticated":
            raise JWTError("Expected a user session")
    else:
        claims = decode_token(token)
        if claims.get("type") != "access":
            raise JWTError("Expected an access token")
    if not claims.get("sub"):
        raise JWTError("Missing identity")
    return claims["sub"]
