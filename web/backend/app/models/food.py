from decimal import Decimal

from sqlalchemy import JSON, CheckConstraint, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, TimestampMixin, UUIDMixin


class Food(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "foods"
    __table_args__ = (
        UniqueConstraint("source", "source_id"),
        CheckConstraint("source IN ('usda','custom','indb','off')"),
        CheckConstraint("(source = 'custom') = (created_by_user_id IS NOT NULL)"),
        CheckConstraint("state IN ('raw','cooked','packaged','unspecified')"),
    )
    name: Mapped[str] = mapped_column(Text)
    name_normalized: Mapped[str] = mapped_column(Text)
    search_aliases: Mapped[str] = mapped_column(Text, default="", server_default="")
    search_rank: Mapped[int] = mapped_column(Integer, default=100, server_default="100")
    source: Mapped[str] = mapped_column(String(12))
    source_id: Mapped[str] = mapped_column(String(64))
    release: Mapped[str | None]
    state: Mapped[str]
    category: Mapped[str | None]
    is_recipe: Mapped[bool] = mapped_column(default=False)
    created_by_user_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    kcal: Mapped[Decimal] = mapped_column(Numeric)
    protein_g: Mapped[Decimal] = mapped_column(Numeric)
    carbs_g: Mapped[Decimal] = mapped_column(Numeric)
    fat_g: Mapped[Decimal] = mapped_column(Numeric)
    fiber_g: Mapped[Decimal | None] = mapped_column(Numeric)
    sugar_g: Mapped[Decimal | None] = mapped_column(Numeric)
    sodium_mg: Mapped[Decimal | None] = mapped_column(Numeric)
    micronutrients: Mapped[dict] = mapped_column(JSON, default=dict)
    # Preserve the original label values and serving weight for private foods.
    entered_basis: Mapped[dict | None] = mapped_column(JSON)
    units: Mapped[list["FoodUnit"]] = relationship(
        cascade="all, delete-orphan", order_by="FoodUnit.unit_name"
    )


class FoodUnit(Base):
    __tablename__ = "food_units"
    __table_args__ = (CheckConstraint("grams_per_unit > 0"),)
    food_id: Mapped[str] = mapped_column(ForeignKey("foods.id", ondelete="CASCADE"), primary_key=True)
    unit_name: Mapped[str] = mapped_column(Text, primary_key=True)
    grams_per_unit: Mapped[Decimal] = mapped_column(Numeric)


class FoodRecipe(Base):
    __tablename__ = "food_recipes"
    __table_args__ = (CheckConstraint("yield_g > 0 AND servings > 0"),)
    food_id: Mapped[str] = mapped_column(ForeignKey("foods.id", ondelete="CASCADE"), primary_key=True)
    yield_g: Mapped[Decimal] = mapped_column(Numeric)
    servings: Mapped[int]


class FoodRecipeIngredient(Base):
    __tablename__ = "food_recipe_ingredients"
    __table_args__ = (CheckConstraint("grams > 0"),)
    recipe_id: Mapped[str] = mapped_column(
        ForeignKey("food_recipes.food_id", ondelete="CASCADE"), primary_key=True
    )
    food_id: Mapped[str] = mapped_column(ForeignKey("foods.id"), primary_key=True)
    grams: Mapped[Decimal] = mapped_column(Numeric)
