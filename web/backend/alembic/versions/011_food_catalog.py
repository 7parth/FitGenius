"""Add food catalog and portion snapshots to the existing nutrition log."""
from alembic import op

revision = "011"
down_revision = "010"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        CREATE TABLE foods (
            id varchar(36) PRIMARY KEY, created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
            name text NOT NULL, name_normalized text NOT NULL, source varchar(12) NOT NULL,
            source_id varchar(64) NOT NULL, release varchar, category varchar, state varchar NOT NULL,
            is_recipe boolean NOT NULL DEFAULT false,
            created_by_user_id varchar(36) REFERENCES users(id) ON DELETE CASCADE,
            kcal numeric NOT NULL, protein_g numeric NOT NULL, carbs_g numeric NOT NULL, fat_g numeric NOT NULL,
            fiber_g numeric, sugar_g numeric, sodium_mg numeric, micronutrients json NOT NULL, entered_basis json,
            UNIQUE(source, source_id), CHECK(source IN ('usda','custom','indb','off')),
            CHECK((source = 'custom') = (created_by_user_id IS NOT NULL)),
            CHECK(state IN ('raw','cooked','packaged','unspecified'))
        )
    """)
    op.execute("CREATE INDEX ix_foods_created_by_user_id ON foods(created_by_user_id)")
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.execute("CREATE INDEX ix_foods_search ON foods USING gin(name_normalized gin_trgm_ops)")
    op.execute("""
        CREATE TABLE food_units (
            food_id varchar(36) REFERENCES foods(id) ON DELETE CASCADE, unit_name text,
            grams_per_unit numeric NOT NULL CHECK (grams_per_unit > 0), PRIMARY KEY(food_id, unit_name)
        )
    """)
    op.execute("""
        CREATE TABLE food_recipes (
            food_id varchar(36) PRIMARY KEY REFERENCES foods(id) ON DELETE CASCADE,
            yield_g numeric NOT NULL, servings integer NOT NULL, CHECK(yield_g > 0 AND servings > 0)
        )
    """)
    op.execute("""
        CREATE TABLE food_recipe_ingredients (
            recipe_id varchar(36) REFERENCES food_recipes(food_id) ON DELETE CASCADE,
            food_id varchar(36) REFERENCES foods(id), grams numeric NOT NULL CHECK(grams > 0),
            PRIMARY KEY(recipe_id, food_id)
        )
    """)
    op.execute("""
        ALTER TABLE nutrition_logs
            ALTER COLUMN name TYPE text, ALTER COLUMN calories TYPE numeric,
            ALTER COLUMN protein_g TYPE numeric USING protein_g::text::numeric,
            ALTER COLUMN carbs_g TYPE numeric USING carbs_g::text::numeric,
            ALTER COLUMN fat_g TYPE numeric USING fat_g::text::numeric,
            ADD COLUMN food_id varchar(36) REFERENCES foods(id),
            ADD COLUMN grams numeric, ADD COLUMN original_amount numeric,
            ADD COLUMN original_unit text, ADD COLUMN food_snapshot json
    """)
    # These are FastAPI-owned tables. Supabase REST roles must not bypass app ownership checks.
    for table in ("foods", "food_units", "food_recipes", "food_recipe_ingredients", "nutrition_logs"):
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
    op.execute("CREATE INDEX ix_nutrition_logs_user_food ON nutrition_logs(user_id, food_id, log_date)")


def downgrade():
    op.execute("DROP INDEX ix_nutrition_logs_user_food")
    op.execute("""
        ALTER TABLE nutrition_logs DROP COLUMN food_snapshot, DROP COLUMN original_unit,
            DROP COLUMN original_amount, DROP COLUMN grams, DROP COLUMN food_id,
            ALTER COLUMN name TYPE varchar(200), ALTER COLUMN calories TYPE integer,
            ALTER COLUMN protein_g TYPE double precision, ALTER COLUMN carbs_g TYPE double precision,
            ALTER COLUMN fat_g TYPE double precision
    """)
    for name in ("food_recipe_ingredients", "food_recipes", "food_units", "foods"):
        op.drop_table(name)
