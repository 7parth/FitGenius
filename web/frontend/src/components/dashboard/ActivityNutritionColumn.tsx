import { useState } from 'react'
import { Link } from 'react-router-dom'

export interface RecommendedExercise {
  exercise_id: string
  name: string
  category?: string
  difficulty?: string
  sets?: number
  reps?: number | null
  duration_seconds?: number | null
  rest_seconds?: number
  supports_pose_analysis?: boolean
}

export interface RecentWorkoutSummary {
  id: string
  name: string
  duration_seconds?: number | null
  total_volume_kg?: number
  total_calories?: number | null
  completed_at?: string | null
}

export interface NutritionLogPoint {
  id: string
  meal_type?: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

interface ActivityNutritionColumnProps {
  plan?: {
    id?: string
    stage?: string
    confidence_score?: number
    payload?: {
      rationale?: string
      estimated_duration_minutes?: number
      exercises?: RecommendedExercise[]
    }
  } | null
  planLoading: boolean
  recentWorkout?: RecentWorkoutSummary | null
  onStartPlan: () => void
  onGeneratePlan: () => void
  generatingPlan: boolean
  nutrition: {
    calories: number
    caloriesGoal: number
    protein: number
    proteinGoal: number
    carbs: number
    carbsGoal: number
    fat: number
    fatGoal: number
    logs: NutritionLogPoint[]
    dateLabel?: string
    lastLoggedSummary?: { date: string; calories: number } | null
  }
}

const STAGE_LABEL: Record<string, string> = {
  rule_based: 'Rule-Based',
  content_based: 'Content-Based',
  ml_hybrid: 'ML Hybrid',
}

function buildSparklinePoints(
  logs: NutritionLogPoint[],
  accessor: (item: NutritionLogPoint) => number,
  goal: number,
): string {
  const slots = ['breakfast', 'lunch', 'dinner', 'snack']
  const slotTotals = slots.map((slot) =>
    logs
      .filter((l) => (l.meal_type || 'snack') === slot)
      .reduce((sum, l) => sum + (accessor(l) || 0), 0),
  )
  const hasValues = slotTotals.some((v) => v > 0)
  const normalized = hasValues
    ? slotTotals.map((v) => Math.max(0.12, Math.min(0.92, v / Math.max(1, goal * 0.45))))
    : [0.06, 0.06, 0.06, 0.06, 0.06]

  const series = hasValues
    ? [0.14, ...normalized, normalized[normalized.length - 1] * 0.85]
    : [0.06, ...normalized, 0.06]
  const width = 140
  const height = 42
  const coords = series.map((val, idx) => ({
    x: (idx / (series.length - 1)) * width,
    y: height - val * (height - 8) - 4,
  }))

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`
  for (let i = 0; i < coords.length - 1; i++) {
    const cx = ((coords[i].x + coords[i + 1].x) / 2).toFixed(1)
    d += ` C ${cx} ${coords[i].y.toFixed(1)}, ${cx} ${coords[i + 1].y.toFixed(1)}, ${coords[
      i + 1
    ].x.toFixed(1)} ${coords[i + 1].y.toFixed(1)}`
  }
  return d
}

export function ActivityNutritionColumn({
  plan,
  planLoading,
  recentWorkout,
  onStartPlan,
  onGeneratePlan,
  generatingPlan,
  nutrition,
}: ActivityNutritionColumnProps) {
  const [showPlanDrawer, setShowPlanDrawer] = useState(false)

  const planExercises = plan?.payload?.exercises ?? []
  const stageBadge = plan?.stage ? STAGE_LABEL[plan.stage] ?? plan.stage : 'Personalized'
  const estDuration = plan?.payload?.estimated_duration_minutes ?? 45
  const recentMinutes = recentWorkout?.duration_seconds
    ? Math.max(1, Math.round(recentWorkout.duration_seconds / 60))
    : null

  const heroTitle =
    planExercises.length > 0
      ? "Today's Workout Plan"
      : recentWorkout?.name || 'Daily Training'

  const heroPrimaryStat =
    planExercises.length > 0
      ? `${planExercises.length} exercises`
      : recentWorkout?.total_calories
      ? `${Math.round(recentWorkout.total_calories)} kcal`
      : 'No plan yet'

  const heroDuration =
    planExercises.length > 0
      ? `${estDuration} min`
      : recentMinutes != null
      ? `${recentMinutes} min`
      : '—'

  const macroCards = [
    {
      id: 'calories',
      label: 'Calories',
      value: `${Math.round(nutrition.calories).toLocaleString()} kcal`,
      target: `${Math.round(nutrition.caloriesGoal).toLocaleString()} goal`,
      pct: Math.min(100, Math.round((nutrition.calories / Math.max(1, nutrition.caloriesGoal)) * 100)),
      color: '#F59E0B',
      accentText: 'text-amber-300',
      icon: 'local_fire_department',
      path: buildSparklinePoints(nutrition.logs, (l) => l.calories, nutrition.caloriesGoal),
    },
    {
      id: 'protein',
      label: 'Protein',
      value: `${Math.round(nutrition.protein)} g`,
      target: `${Math.round(nutrition.proteinGoal)} g goal`,
      pct: Math.min(100, Math.round((nutrition.protein / Math.max(1, nutrition.proteinGoal)) * 100)),
      color: '#A78BFA',
      accentText: 'text-violet-300',
      icon: 'egg_alt',
      path: buildSparklinePoints(nutrition.logs, (l) => l.protein_g, nutrition.proteinGoal),
    },
    {
      id: 'carbs',
      label: 'Carbs',
      value: `${Math.round(nutrition.carbs)} g`,
      target: `${Math.round(nutrition.carbsGoal)} g goal`,
      pct: Math.min(100, Math.round((nutrition.carbs / Math.max(1, nutrition.carbsGoal)) * 100)),
      color: '#60A5FA',
      accentText: 'text-sky-300',
      icon: 'bakery_dining',
      path: buildSparklinePoints(nutrition.logs, (l) => l.carbs_g, nutrition.carbsGoal),
    },
    {
      id: 'fat',
      label: 'Fats',
      value: `${Math.round(nutrition.fat)} g`,
      target: `${Math.round(nutrition.fatGoal)} g goal`,
      pct: Math.min(100, Math.round((nutrition.fat / Math.max(1, nutrition.fatGoal)) * 100)),
      color: '#4EDEA3',
      accentText: 'text-emerald-300',
      icon: 'water_drop',
      path: buildSparklinePoints(nutrition.logs, (l) => l.fat_g, nutrition.fatGoal),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Pastel Peach Hero Daily Workout / Activity Card */}
      <article className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#F9D3B8] via-[#F5C09E] to-[#EDA984] text-[#141720] p-5 shadow-[0_14px_34px_rgba(245,192,158,0.14)] flex flex-col justify-between gap-4">
        {/* Subtle decorative vector path lines */}
        <svg
          viewBox="0 0 180 120"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -top-2 w-44 h-28 opacity-25"
        >
          <path
            d="M10 95 C 45 75, 58 25, 102 42 C 134 54, 140 16, 172 18"
            stroke="#593524"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <path
            d="M30 112 C 68 92, 92 64, 128 74 C 152 80, 165 56, 178 48"
            stroke="#593524"
            strokeWidth="1.2"
          />
          <circle cx="102" cy="42" r="5" fill="#141720" fillOpacity="0.6" />
        </svg>

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-[#141720]/10 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-xl text-[#141720]" aria-hidden="true">
                directions_run
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight truncate">
                  {heroTitle}
                </h2>
                {planExercises.length > 0 && (
                  <span
                    className="w-5 h-5 rounded-full bg-[#15803D] text-white inline-flex items-center justify-center shrink-0"
                    title={`${stageBadge} recommendation ready`}
                  >
                    <span className="material-symbols-outlined text-xs" aria-hidden="true">
                      check
                    </span>
                  </span>
                )}
              </div>
              <p className="text-[12px] font-medium text-[#141720]/75">
                {planLoading
                  ? 'Loading plan…'
                  : planExercises.length > 0
                  ? `${stageBadge}${
                      plan?.confidence_score != null
                        ? ` · ${Math.round(plan.confidence_score * 100)}% fit match`
                        : ''
                    }`
                  : recentWorkout?.completed_at
                  ? `Last completed ${new Date(recentWorkout.completed_at).toLocaleDateString()}`
                  : 'Generate a workout plan matched to your profile'}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom 2 Icon Metrics + Action */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-[#141720]/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-base text-[#141720]" aria-hidden="true">
                  fitness_center
                </span>
              </span>
              <div>
                <p className="text-[11px] font-medium text-[#141720]/70 leading-none">
                  {planExercises.length > 0 ? 'Protocol' : 'Output'}
                </p>
                <p className="font-display text-base font-bold leading-tight mt-0.5 tabular-nums">
                  {heroPrimaryStat}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-[#141720]/10 flex items-center justify-center">
                <span className="material-symbols-outlined text-base text-[#141720]" aria-hidden="true">
                  schedule
                </span>
              </span>
              <div>
                <p className="text-[11px] font-medium text-[#141720]/70 leading-none">Duration</p>
                <p className="font-display text-base font-bold leading-tight mt-0.5 tabular-nums">
                  {heroDuration}
                </p>
              </div>
            </div>
          </div>

          {planExercises.length > 0 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPlanDrawer((v) => !v)}
                aria-expanded={showPlanDrawer}
                className="px-3 py-1.5 rounded-full bg-[#141720]/10 hover:bg-[#141720]/20 text-[#141720] text-[12px] font-semibold transition-colors"
              >
                {showPlanDrawer ? 'Hide list' : 'Preview'}
              </button>
              <button
                type="button"
                onClick={onStartPlan}
                className="px-3.5 py-1.5 rounded-full bg-[#141720] hover:bg-[#1f2433] text-[#F9D3B8] text-[12px] font-semibold inline-flex items-center gap-1 transition-all shadow-sm"
              >
                <span className="material-symbols-outlined text-sm" aria-hidden="true">play_arrow</span>
                <span>Start</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onGeneratePlan}
              disabled={generatingPlan}
              className="px-3.5 py-1.5 rounded-full bg-[#141720] text-[#F9D3B8] text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">auto_awesome</span>
              <span>{generatingPlan ? 'Generating…' : 'Generate Plan'}</span>
            </button>
          )}
        </div>

        {/* Expandable Prescribed Exercises Preview */}
        {showPlanDrawer && planExercises.length > 0 && (
          <ul className="relative z-10 mt-1 space-y-1.5 border-t border-[#141720]/15 pt-3">
            {planExercises.slice(0, 4).map((ex, i) => (
              <li
                key={ex.exercise_id || i}
                className="flex items-center justify-between text-[12px] bg-white/35 rounded-xl px-3 py-1.5"
              >
                <span className="font-semibold truncate pr-2">{ex.name}</span>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="text-[#141720]/75">
                    {ex.sets ?? 3}×{ex.reps ?? `${ex.duration_seconds ?? 30}s`}
                  </span>
                  {ex.supports_pose_analysis && (
                    <Link
                      to="/workout/pose"
                      className="px-2 py-0.5 rounded-full bg-[#141720] text-[#93D5FF] text-[10px] font-semibold"
                    >
                      Pose
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>

      {/* Nutrition Today 2x2 Sparkline Grid */}
      <section aria-label="Nutrition macro overview" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h2 className="text-[13px] font-semibold text-[#B7C0D1]">Nutrition Today</h2>
            {nutrition.dateLabel && (
              <span className="text-[11px] font-medium text-[#7F899E] tabular-nums">
                · {nutrition.dateLabel}
              </span>
            )}
          </div>
          <Link to="/nutrition" className="text-[12px] font-medium text-[#93D5FF] hover:underline">
            Open planner →
          </Link>
        </div>

        {nutrition.calories === 0 && nutrition.lastLoggedSummary && (
          <Link
            to="/nutrition"
            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11.5px] text-[#9BA5B8] hover:text-white transition-colors"
          >
            <span>No meals logged yet today</span>
            <span className="text-[#93D5FF] font-medium tabular-nums">
              Last log {nutrition.lastLoggedSummary.date}:{' '}
              {Math.round(nutrition.lastLoggedSummary.calories).toLocaleString()} kcal →
            </span>
          </Link>
        )}

        <div className="grid grid-cols-2 gap-3.5">
          {macroCards.map((card) => (
            <Link
              key={card.id}
              to="/nutrition"
              className="glass-card rounded-[20px] p-4 hover:border-white/[0.16] transition-all group flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#B9C2D3]">
                  <span
                    className={`material-symbols-outlined text-[15px] ${card.accentText}`}
                    aria-hidden="true"
                  >
                    {card.icon}
                  </span>
                  <span>{card.label}</span>
                </span>
                <span className={`text-[11px] font-semibold tabular-nums ${card.accentText}`}>
                  {card.pct}%
                </span>
              </div>

              <div>
                <p className="font-display text-xl font-bold text-white tabular-nums leading-tight">
                  {card.value}
                </p>
                <p className="text-[11px] text-[#7F899E] tabular-nums">{card.target}</p>
              </div>

              {/* Integrated Sparkline Wave */}
              <svg
                viewBox="0 0 140 42"
                fill="none"
                aria-hidden="true"
                className="w-full h-10 overflow-visible"
              >
                <defs>
                  <linearGradient id={`grad-${card.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={card.color} stopOpacity="0.32" />
                    <stop offset="100%" stopColor={card.color} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d={`${card.path} L 140 42 L 0 42 Z`}
                  fill={`url(#grad-${card.id})`}
                />
                <path
                  d={card.path}
                  stroke={card.color}
                  strokeWidth="2"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
