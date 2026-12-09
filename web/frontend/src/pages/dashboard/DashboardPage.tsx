import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  LIVE_DASHBOARD_QUERY_OPTIONS,
  useLiveDashboardDefaults,
  useLocalIsoDate,
} from '@/lib/useLocalIsoDate'
import { api, getErrorMessage, nutritionApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { toast } from '@/components/ui/Toast'
import {
  ActivityNutritionColumn,
  type RecommendedExercise,
  type RecentWorkoutSummary,
} from '@/components/dashboard/ActivityNutritionColumn'
import { PoseStudioCenterCard } from '@/components/dashboard/PoseStudioCenterCard'
import { HealthMetricsColumn } from '@/components/dashboard/HealthMetricsColumn'
import { ActivityTrackingCard } from '@/components/dashboard/ActivityTrackingCard'
import { TrainingProgressCard } from '@/components/dashboard/TrainingProgressCard'

export default function DashboardPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const todayIso = useLocalIsoDate()
  useLiveDashboardDefaults(qc)

  const progress = useQuery({
    queryKey: ['progress-summary'],
    queryFn: () => api.get('/progress/summary').then((r) => r.data),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const recentWorkouts = useQuery<{ items?: RecentWorkoutSummary[] }>({
    queryKey: ['workout-history', 'dashboard'],
    queryFn: () =>
      api.get('/workouts/history', { params: { page: 1, page_size: 1 } }).then((r) => r.data).catch(() => ({ items: [] })),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const latestPlan = useQuery({
    queryKey: ['recommendation-latest'],
    queryFn: async () => {
      try {
        const res = await api.get('/recommendations/latest')
        return res.data
      } catch (err: unknown) {
        if (typeof err === 'object' && err !== null && 'response' in err) {
          const status = (err as { response?: { status?: number } }).response?.status
          if (status === 404) return null
        }
        throw err
      }
    },
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const nutritionToday = useQuery({
    queryKey: ['nutrition-today', todayIso],
    queryFn: () => nutritionApi.getTodaySummary(todayIso),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const nutritionHistory = useQuery({
    queryKey: ['nutrition-history', 'dashboard', todayIso],
    queryFn: () => nutritionApi.getHistory(7, todayIso).catch(() => null),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const gamification = useQuery({
    queryKey: ['gamification-summary'],
    queryFn: () => api.get('/gamification/summary').then((r) => r.data),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const wearablesLatest = useQuery({
    queryKey: ['wearable-data', 'dashboard'],
    queryFn: () =>
      api.get('/wearables/data', { params: { page: 1, page_size: 1 } }).then((r) => r.data),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const fatigue = useQuery({
    queryKey: ['wearable-fatigue'],
    queryFn: () => api.get('/wearables/fatigue').then((r) => r.data).catch(() => null),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const poseHistory = useQuery({
    queryKey: ['pose-history', 'dashboard'],
    queryFn: () =>
      api.get('/pose/sessions/history', { params: { page: 1, page_size: 3 } }).then((r) => r.data).catch(() => []),
    ...LIVE_DASHBOARD_QUERY_OPTIONS,
  })

  const generateRecommendation = useMutation({
    mutationFn: () => api.post('/recommendations/generate', {}).then((r) => r.data),
    onSuccess: (plan) => {
      qc.setQueryData(['recommendation-latest'], plan)
      toast.success('Updated your workout recommendation.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const firstName = user?.display_name?.split(' ')[0] || ''
  const latestWearable = Array.isArray(wearablesLatest.data)
    ? wearablesLatest.data[0]
    : wearablesLatest.data?.items?.[0]

  const latestPose = Array.isArray(poseHistory.data) ? poseHistory.data[0] : null
  const recentWorkout = recentWorkouts.data?.items?.[0] ?? null
  const plan = latestPlan.data
  const planExercises: RecommendedExercise[] = plan?.payload?.exercises ?? []

  const calConsumed = Math.round(nutritionToday.data?.total_calories ?? 0)
  const calGoal = Math.max(1, nutritionToday.data?.goal?.target_calories ?? 2200)
  const protein = Math.round(nutritionToday.data?.total_protein_g ?? 0)
  const proteinGoal = Math.max(1, nutritionToday.data?.goal?.target_protein_g ?? 150)
  const carbs = Math.round(nutritionToday.data?.total_carbs_g ?? 0)
  const carbsGoal = Math.max(1, nutritionToday.data?.goal?.target_carbs_g ?? 220)
  const fat = Math.round(nutritionToday.data?.total_fat_g ?? 0)
  const fatGoal = Math.max(1, nutritionToday.data?.goal?.target_fat_g ?? 70)

  const streakDays = progress.data?.current_streak_days ?? 0
  const sessionsThisWeek = progress.data?.sessions_this_week ?? 0
  const totalSessions = progress.data?.total_sessions ?? 0
  const totalDurationMinutes = progress.data?.total_duration_minutes ?? 0
  const totalCalories = progress.data?.total_calories ?? 0

  const xpTotal = gamification.data?.total_points ?? 0
  const xpNext = gamification.data?.points_to_next_level ?? 0
  const xpLevel = gamification.data?.level ?? 1

  const todayDateLabel = new Date(`${todayIso}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
  const historyPoints: { date: string; calories: number }[] = nutritionHistory.data?.points ?? []
  const lastNonZeroPoint = [...historyPoints]
    .reverse()
    .find((pt) => pt.date !== todayIso && pt.calories > 0)
  const lastLoggedSummary = lastNonZeroPoint
    ? {
        date: new Date(`${lastNonZeroPoint.date}T00:00:00`).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        calories: lastNonZeroPoint.calories,
      }
    : null

  const isSyncing =
    progress.isFetching ||
    nutritionToday.isFetching ||
    wearablesLatest.isFetching ||
    gamification.isFetching ||
    poseHistory.isFetching
  const latestSyncMs = Math.max(
    progress.dataUpdatedAt || 0,
    nutritionToday.dataUpdatedAt || 0,
    wearablesLatest.dataUpdatedAt || 0,
    gamification.dataUpdatedAt || 0,
  )
  const syncTimeLabel =
    latestSyncMs > 0
      ? new Date(latestSyncMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : null

  return (
    <div className="space-y-5 pb-6">
      {/* Greeting & Quick Actions Bar */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
        <div className="flex items-start gap-3">
          <span
            className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 to-orange-500/20 border border-amber-400/25 flex items-center justify-center text-amber-300 shrink-0 mt-0.5"
            aria-hidden="true"
          >
            <span
              className="material-symbols-outlined text-2xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              local_fire_department
            </span>
          </span>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Welcome back{firstName ? `, ${firstName}` : ''}
              <span className="sr-only"> — Dashboard</span>
            </h1>
            <p className="text-[13px] text-[#9BA5B8] mt-0.5">
              {streakDays > 0
                ? `${streakDays}-day streak active — stay consistent with your workouts, nutrition, and form checks.`
                : 'Check your progress, generate today’s plan, and track live form and recovery.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void qc.invalidateQueries()}
            title="Refresh live dashboard data"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[12px] text-[#B7C0D1] hover:text-white transition-all tabular-nums"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isSyncing ? 'bg-amber-300 animate-pulse' : 'bg-emerald-400'
              }`}
              aria-hidden="true"
            />
            <span>{isSyncing ? 'Syncing…' : syncTimeLabel ? `Live · ${syncTimeLabel}` : 'Live'}</span>
            <span
              className={`material-symbols-outlined text-sm text-[#93D5FF] ${
                isSyncing ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            >
              refresh
            </span>
          </button>
          <Link
            to="/workout/pose"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-white text-[13px] font-medium transition-all"
          >
            <span className="material-symbols-outlined text-base text-[#93D5FF]" aria-hidden="true">
              accessibility_new
            </span>
            <span>Open Pose Tracker</span>
          </Link>
          <button
            type="button"
            onClick={() => generateRecommendation.mutate()}
            disabled={generateRecommendation.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#93D5FF] to-[#5CE1E6] text-[#0D131E] hover:brightness-110 active:scale-95 text-[13px] font-semibold shadow-[0_6px_20px_rgba(147,213,255,0.25)] transition-all disabled:opacity-60"
          >
            <span
              className={`material-symbols-outlined text-base ${
                generateRecommendation.isPending ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            >
              {generateRecommendation.isPending ? 'sync' : 'auto_awesome'}
            </span>
            <span>{generateRecommendation.isPending ? 'Generating…' : 'Refresh AI Plan'}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Bento Grid: Left Activity/Nutrition · Center Pose Anatomy · Right Health Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-4 flex flex-col">
          <ActivityNutritionColumn
            plan={plan}
            planLoading={latestPlan.isLoading}
            recentWorkout={recentWorkout}
            onStartPlan={() => navigate('/workout/recommend')}
            onGeneratePlan={() => generateRecommendation.mutate()}
            generatingPlan={generateRecommendation.isPending}
            nutrition={{
              calories: calConsumed,
              caloriesGoal: calGoal,
              protein,
              proteinGoal,
              carbs,
              carbsGoal,
              fat,
              fatGoal,
              logs: nutritionToday.data?.logs ?? [],
              dateLabel: todayDateLabel,
              lastLoggedSummary,
            }}
          />
        </div>

        <div className="lg:col-span-4 flex flex-col">
          <PoseStudioCenterCard
            latestPose={latestPose}
            recommendedExercises={planExercises}
          />
        </div>

        <div className="lg:col-span-4 flex flex-col">
          <HealthMetricsColumn
            caloriesConsumed={calConsumed}
            caloriesGoal={calGoal}
            dateLabel={todayDateLabel}
            waterMl={Math.round(nutritionToday.data?.total_water_ml ?? 0)}
            waterGoalMl={Math.round(nutritionToday.data?.goal?.target_water_ml ?? 3000)}
            wearable={latestWearable}
            fatigueLevel={fatigue.data?.fatigue_level}
            wearableDisclaimer={fatigue.data?.disclaimer}
          />
        </div>
      </div>

      {/* Bottom Bento Row: Activity Tracking (8 cols) + Training Progress (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 flex flex-col">
          <ActivityTrackingCard
            sessionsThisWeek={sessionsThisWeek}
            totalSessions={totalSessions}
            totalDurationMinutes={totalDurationMinutes}
            totalCalories={totalCalories}
          />
        </div>

        <div className="xl:col-span-4 flex flex-col">
          <TrainingProgressCard
            level={xpLevel}
            totalPoints={xpTotal}
            pointsToNextLevel={xpNext}
            streakDays={streakDays}
          />
        </div>
      </div>
    </div>
  )
}
