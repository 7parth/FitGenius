"""Add the account_deleted audit action.

Revision ID: 005
Revises: 004
"""

from collections.abc import Sequence

from alembic import op

revision: str = "005"
down_revision: str | None = "004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # PostgreSQL 12+ allows adding a value inside Alembic's transaction as long
    # as it is not used in that same transaction.
    op.execute("ALTER TYPE audit_action ADD VALUE IF NOT EXISTS 'account_deleted'")


def downgrade() -> None:
    # PostgreSQL cannot remove a single enum value without recreating the type.
    # The value is simply left unused after a downgrade.
    pass
