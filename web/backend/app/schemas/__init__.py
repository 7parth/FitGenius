from .admin import (  # noqa: F401
    AdminStatsResponse,
    AdminUserListResponse,
    AdminUserUpdate,
    ChallengeCreate,
)
from .auth import (  # noqa: F401
    AccessTokenResponse,
    LoginRequest,
    MeResponse,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from .coach import (  # noqa: F401
    ConversationDetailResponse,
    ConversationSummary,
    SendMessageRequest,
    SendMessageResponse,
)
from .exercise import (  # noqa: F401
    ExerciseCreate,
    ExerciseListResponse,
    ExerciseResponse,
    ExerciseUpdate,
)
from .gamification import (  # noqa: F401
    AchievementResponse,
    ChallengeProgressResponse,
    ChallengeResponse,
    GamificationSummaryResponse,
    JoinChallengeRequest,
    LeaderboardResponse,
    UpdateChallengeProgressRequest,
    UserAchievementResponse,
)
from .profile import (  # noqa: F401
    AccessibilityProfileResponse,
    AccessibilityProfileUpdate,
    BasicProfileUpdate,
    FitnessProfileUpdate,
    OnboardingCompleteRequest,
    UserProfileResponse,
)
from .progress import (  # noqa: F401
    ActivityCalendarResponse,
    ExerciseProgressResponse,
    PersonalRecord,
    ProgressHistoryResponse,
    ProgressSummaryResponse,
)
from .recommendation import (  # noqa: F401
    GenerateRecommendationRequest,
    RecommendationFeedbackRequest,
    RecommendationHistoryResponse,
    RecommendationResponse,
)
from .wearable import (  # noqa: F401
    FatigueResponse,
    WearableDataCreate,
    WearableDataResponse,
)
from .workout import (  # noqa: F401
    LogSetRequest,
    StartSessionRequest,
    SwapExerciseRequest,
    WorkoutHistoryResponse,
    WorkoutSessionResponse,
    WorkoutSessionSummary,
    WorkoutTemplateResponse,
)
