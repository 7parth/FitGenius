"""Add hevy_workout_id to workout_sessions and hevy_exercise_template_id to exercises.

Revision ID: 008
Revises: 007
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "008"
down_revision: str | None = "007"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("workout_sessions", sa.Column("hevy_workout_id", sa.String(255), nullable=True))
    op.create_index("ix_workout_sessions_hevy_workout_id", "workout_sessions", ["hevy_workout_id"])
    op.create_unique_constraint(
        "uq_workout_sessions_hevy_workout_id", "workout_sessions", ["hevy_workout_id"]
    )

    op.add_column("exercises", sa.Column("hevy_exercise_template_id", sa.String(255), nullable=True))
    op.create_index(
        "ix_exercises_hevy_exercise_template_id", "exercises", ["hevy_exercise_template_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_exercises_hevy_exercise_template_id", table_name="exercises")
    op.drop_column("exercises", "hevy_exercise_template_id")

    op.drop_constraint("uq_workout_sessions_hevy_workout_id", "workout_sessions", type_="unique")
    op.drop_index("ix_workout_sessions_hevy_workout_id", table_name="workout_sessions")
    op.drop_column("workout_sessions", "hevy_workout_id")
