"""Add nutrition hydration logs and goal metadata columns.

Revision ID: 010
Revises: 009
Create Date: 2026-12-07 23:15:00.000000
"""

from collections.abc import Sequence

from alembic import op

revision: str = "010"
down_revision: str | None = "009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE user_nutrition_goals
        ADD COLUMN IF NOT EXISTS target_water_ml INTEGER NOT NULL DEFAULT 3000
        """
    )
    op.execute(
        """
        ALTER TABLE user_nutrition_goals
        ADD COLUMN IF NOT EXISTS goal_type VARCHAR(40) NOT NULL DEFAULT 'maintenance'
        """
    )
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS water_logs (
            id VARCHAR(36) NOT NULL PRIMARY KEY,
            created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            log_date DATE NOT NULL,
            amount_ml INTEGER NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_water_logs_user_id ON water_logs(user_id)"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_water_logs_log_date ON water_logs(log_date)"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_water_logs_user_date ON water_logs(user_id, log_date)"
    )


def downgrade() -> None:
    op.drop_index("ix_water_logs_user_date", table_name="water_logs")
    op.drop_index("ix_water_logs_log_date", table_name="water_logs")
    op.drop_index("ix_water_logs_user_id", table_name="water_logs")
    op.drop_table("water_logs")
    op.drop_column("user_nutrition_goals", "goal_type")
    op.drop_column("user_nutrition_goals", "target_water_ml")
