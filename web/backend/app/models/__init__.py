# Import all models so SQLAlchemy metadata is fully populated
# and Alembic can detect all tables on import.
from .audit import AuditAction, AuditLog  # noqa: F401
from .base import Base, TimestampMixin, UUIDMixin  # noqa: F401
from .conversation import AIConversation  # noqa: F401
from .exercise import DifficultyLevel, Exercise, ExerciseCategory, MuscleGroup  # noqa: F401
from .food import Food, FoodRecipe, FoodRecipeIngredient, FoodUnit  # noqa: F401
from .gamification import (  # noqa: F401
    Achievement,
    BadgeTier,
    Challenge,
    ChallengeParticipant,
    ChallengeStatus,
    ChallengeType,
    UserAchievement,
    UserGamification,
)
from .hevy import HevyConnection  # noqa: F401
from .notification import Notification, NotificationType  # noqa: F401
from .nutrition import (  # noqa: F401
    DietaryPreference,
    MealType,
    NutritionGoalType,
    NutritionLog,
    UserNutritionGoal,
    WaterLog,
)
from .onboarding import OnboardingJourney  # noqa: F401
from .profile import (  # noqa: F401
    AccessibilityProfile,
    FitnessGoal,
    FitnessLevel,
    FontSizePreference,
    InteractionMode,
    TrainingLocation,
    UserProfile,
)
from .recommendation import FeedbackRating, Recommendation, RecommendationStage  # noqa: F401
from .revoked_token import RevokedRefreshToken  # noqa: F401
from .user import User, UserRole  # noqa: F401
from .wearable import FatigueLevel, WearableData, WearableSource  # noqa: F401
from .workout import (  # noqa: F401
    ExercisePerformance,
    SessionStatus,
    WorkoutSession,
    WorkoutSessionExercise,
    WorkoutTemplate,
    WorkoutTemplateExercise,
)
