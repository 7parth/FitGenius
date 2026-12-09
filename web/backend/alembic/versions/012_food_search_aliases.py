"""Add search_aliases and search_rank to foods for localized Indian search progression."""

from alembic import op

revision = "012"
down_revision = "011"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        """
        ALTER TABLE foods
            ADD COLUMN search_aliases text NOT NULL DEFAULT '',
            ADD COLUMN search_rank integer NOT NULL DEFAULT 100
        """
    )
    op.execute("CREATE INDEX ix_foods_aliases ON foods USING gin(search_aliases gin_trgm_ops)")


def downgrade():
    op.execute("DROP INDEX ix_foods_aliases")
    op.execute(
        """
        ALTER TABLE foods
            DROP COLUMN search_rank,
            DROP COLUMN search_aliases
        """
    )
