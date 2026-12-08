"""Ensure the Hevy sync schema exists after revision 008.

Revision ID: 009
Revises: 008
"""

from alembic import op

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS hevy_workout_id VARCHAR(255)"
    )
    op.execute(
        "ALTER TABLE exercises ADD COLUMN IF NOT EXISTS hevy_exercise_template_id VARCHAR(255)"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_workout_sessions_hevy_workout_id "
        "ON workout_sessions (hevy_workout_id)"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_exercises_hevy_exercise_template_id "
        "ON exercises (hevy_exercise_template_id)"
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conrelid = 'workout_sessions'::regclass
                  AND conname = 'uq_workout_sessions_hevy_workout_id'
            ) THEN
                ALTER TABLE workout_sessions
                ADD CONSTRAINT uq_workout_sessions_hevy_workout_id UNIQUE (hevy_workout_id);
            END IF;
        END $$;
        """
    )


def downgrade() -> None:
    # Revision 008 already expects these objects to exist.
    pass
