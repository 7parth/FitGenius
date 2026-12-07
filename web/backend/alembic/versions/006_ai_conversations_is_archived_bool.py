"""Convert ai_conversations.is_archived from VARCHAR(5) to BOOLEAN.

Revision ID: 006
Revises: 005
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "006"
down_revision: str | None = "005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    dialect = op.get_bind().dialect.name
    if dialect == "postgresql":
        op.execute("ALTER TABLE ai_conversations ALTER COLUMN is_archived DROP DEFAULT")
        op.execute(
            "ALTER TABLE ai_conversations "
            "ALTER COLUMN is_archived TYPE BOOLEAN "
            "USING (lower(trim(is_archived)) IN ('true', 't', '1', 'yes'))"
        )
        op.execute("ALTER TABLE ai_conversations ALTER COLUMN is_archived SET DEFAULT false")
    else:
        with op.batch_alter_table("ai_conversations") as batch_op:
            batch_op.alter_column(
                "is_archived",
                type_=sa.Boolean(),
                existing_type=sa.String(length=5),
                existing_nullable=False,
                server_default=sa.false(),
            )


def downgrade() -> None:
    dialect = op.get_bind().dialect.name
    if dialect == "postgresql":
        op.execute("ALTER TABLE ai_conversations ALTER COLUMN is_archived DROP DEFAULT")
        op.execute(
            "ALTER TABLE ai_conversations "
            "ALTER COLUMN is_archived TYPE VARCHAR(5) "
            "USING (CASE WHEN is_archived THEN 'True' ELSE 'False' END)"
        )
        op.execute("ALTER TABLE ai_conversations ALTER COLUMN is_archived SET DEFAULT 'False'")
    else:
        with op.batch_alter_table("ai_conversations") as batch_op:
            batch_op.alter_column(
                "is_archived",
                type_=sa.String(length=5),
                existing_type=sa.Boolean(),
                existing_nullable=False,
                server_default="False",
            )
