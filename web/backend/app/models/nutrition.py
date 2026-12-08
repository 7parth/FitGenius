import enum
from datetime import date
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Date, Enum, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from .user import User


class MealType(str, enum.Enum):
    breakfast = "breakfast"
    lunch = "lunch"
    dinner = "dinner"
    snack = "snack"


class DietaryPreference(str, enum.Enum):
    anything = "anything"
    vegetarian = "vegetarian"
    vegan = "vegan"
    keto = "keto"
    paleo = "paleo"
    high_protein = "high_protein"


class NutritionGoalType(str, enum.Enum):
    lean_bulk = "lean_bulk"
    fat_loss = "fat_loss"
    maintenance = "maintenance"
    performance = "performance"
    recomp = "recomp"


class UserNutritionGoal(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "user_nutrition_goals"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    target_calories: Mapped[int] = mapped_column(Integer, default=2000, nullable=False)
    target_protein_g: Mapped[int] = mapped_column(Integer, default=150, nullable=False)
    target_carbs_g: Mapped[int] = mapped_column(Integer, default=200, nullable=False)
    target_fat_g: Mapped[int] = mapped_column(Integer, default=65, nullable=False)
    target_water_ml: Mapped[int] = mapped_column(Integer, default=3000, nullable=False)
    goal_type: Mapped[str] = mapped_column(
        String(40),
        default=NutritionGoalType.maintenance.value,
        nullable=False,
    )
    dietary_preference: Mapped[str] = mapped_column(
        Enum(DietaryPreference, name="dietary_preference"),
        default=DietaryPreference.anything,
        nullable=False,
    )

    user: Mapped["User"] = relationship("User", back_populates="nutrition_goal")


class WaterLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "water_logs"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    log_date: Mapped[date] = mapped_column(Date, default=date.today, nullable=False, index=True)
    amount_ml: Mapped[int] = mapped_column(Integer, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="water_logs")


class NutritionLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "nutrition_logs"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    log_date: Mapped[date] = mapped_column(Date, default=date.today, nullable=False, index=True)
    meal_type: Mapped[str] = mapped_column(
        Enum(MealType, name="meal_type"), default=MealType.snack, nullable=False
    )
    name: Mapped[str] = mapped_column(Text, nullable=False)
    calories: Mapped[Decimal] = mapped_column(Numeric, nullable=False)
    protein_g: Mapped[Decimal] = mapped_column(Numeric, default=0.0, nullable=False)
    carbs_g: Mapped[Decimal] = mapped_column(Numeric, default=0.0, nullable=False)
    fat_g: Mapped[Decimal] = mapped_column(Numeric, default=0.0, nullable=False)

    food_id: Mapped[str | None] = mapped_column(ForeignKey("foods.id"))
    grams: Mapped[Decimal | None] = mapped_column(Numeric)
    original_amount: Mapped[Decimal | None] = mapped_column(Numeric)
    original_unit: Mapped[str | None] = mapped_column(Text)
    food_snapshot: Mapped[dict | None] = mapped_column(JSON)

    user: Mapped["User"] = relationship("User", back_populates="nutrition_logs")
