import { useState } from 'react'
import { Link } from 'react-router-dom'
import TopographyPattern from '@/components/brand/TopographyPattern'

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
      color: '#D97850',
      accentText: 'text-[#BE603D]',
      icon: 'local_fire_department',
      path: buildSparklinePoints(nutrition.logs, (l) => l.calories, nutrition.caloriesGoal),
    },
    {
      id: 'protein',
      label: 'Protein',
      value: `${Math.round(nutrition.protein)} g`,
      target: `${Math.round(nutrition.proteinGoal)} g goal`,
      pct: Math.min(100, Math.round((nutrition.protein / Math.max(1, nutrition.proteinGoal)) * 100)),
      color: '#2F4858',
      accentText: 'text-[#2F4858]',
      icon: 'egg_alt',
      path: buildSparklinePoints(nutrition.logs, (l) => l.protein_g, nutrition.proteinGoal),
    },
    {
      id: 'carbs',
      label: 'Carbs',
      value: `${Math.round(nutrition.carbs)} g`,
      target: `${Math.round(nutrition.carbsGoal)} g goal`,
      pct: Math.min(100, Math.round((nutrition.carbs / Math.max(1, nutrition.carbsGoal)) * 100)),
      color: '#68645F',
      accentText: 'text-[#68645F]',
      icon: 'bakery_dining',
      path: buildSparklinePoints(nutrition.logs, (l) => l.carbs_g, nutrition.carbsGoal),
    },
    {
      id: 'fat',
      label: 'Fats',
      value: `${Math.round(nutrition.fat)} g`,
      target: `${Math.round(nutrition.fatGoal)} g goal`,
      pct: Math.min(100, Math.round((nutrition.fat / Math.max(1, nutrition.fatGoal)) * 100)),
      color: '#2F5D4A',
      accentText: 'text-[#2F5D4A]',
      icon: 'water_drop',
      path: buildSparklinePoints(nutrition.logs, (l) => l.fat_g, nutrition.fatGoal),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Dark Contrast Feature Hero Daily Workout Card */}
      <article className="relative overflow-hidden rounded-[6px] bg-[#191919] border border-[#191919] text-[#F8F6F0] p-5 flex flex-col justify-between gap-4">
        <TopographyPattern tone="copper" opacity={0.13} />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-[4px] bg-[#F8F6F0]/10 border border-[#F8F6F0]/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-xl text-[#D97850]" aria-hidden="true">
                directions_run
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F8F6F0] truncate">
                  {heroTitle}
                </h2>
                {planExercises.length > 0 && (
                  <span
                    className="w-5 h-5 rounded-[2px] bg-[#2F5D4A] text-[#F8F6F0] inline-flex items-center justify-center shrink-0"
                    title={`${stageBadge} recommendation ready`}
                  >
                    <span className="material-symbols-outlined text-xs" aria-hidden="true">
                      check
                    </span>
                  </span>
                )}
              </div>
              <p className="font-mono text-[11px] font-medium text-[#DED9D0] mt-0.5">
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
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2A2927]">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-[4px] bg-[#2A2927] flex items-center justify-center">
                <span className="material-symbols-outlined text-base text-[#D97850]" aria-hidden="true">
                  fitness_center
                </span>
              </span>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#DED9D0]/70 leading-none">
                  {planExercises.length > 0 ? 'Protocol' : 'Output'}
                </p>
                <p className="text-base font-bold text-[#F8F6F0] leading-tight mt-0.5 tabular-nums">
                  {heroPrimaryStat}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-[4px] bg-[#2A2927] flex items-center justify-center">
                <span className="material-symbols-outlined text-base text-[#D97850]" aria-hidden="true">
                  schedule
                </span>
              </span>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#DED9D0]/70 leading-none">Duration</p>
                <p className="text-base font-bold text-[#F8F6F0] leading-tight mt-0.5 tabular-nums">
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
                className="px-3 py-1.5 rounded-[2px] border border-[#68645F] hover:bg-[#2A2927] text-[#F8F6F0] text-[12px] font-medium transition-colors"
              >
                {showPlanDrawer ? 'Hide list' : 'Preview'}
              </button>
              <button
                type="button"
                onClick={onStartPlan}
                className="px-3.5 py-1.5 rounded-[2px] bg-[#D97850] hover:bg-[#BE603D] text-[#F8F6F0] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors"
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
              className="px-3.5 py-1.5 rounded-[2px] bg-[#D97850] hover:bg-[#BE603D] text-[#F8F6F0] text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-60 transition-colors"
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">auto_awesome</span>
              <span>{generatingPlan ? 'Generating…' : 'Generate Plan'}</span>
            </button>
          )}
        </div>

        {/* Expandable Prescribed Exercises Preview */}
        {showPlanDrawer && planExercises.length > 0 && (
          <ul className="relative z-10 mt-1 space-y-1.5 border-t border-[#2A2927] pt-3">
            {planExercises.slice(0, 4).map((ex, i) => (
              <li
                key={ex.exercise_id || i}
                className="flex items-center justify-between text-[12px] bg-[#22211F] border border-[#2A2927] rounded-[4px] px-3 py-1.5"
              >
                <span className="font-medium text-[#F8F6F0] truncate pr-2">{ex.name}</span>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-mono text-[#DED9D0]">
                    {ex.sets ?? 3}×{ex.reps ?? `${ex.duration_seconds ?? 30}s`}
                  </span>
                  {ex.supports_pose_analysis && (
                    <Link
                      to="/workout/pose"
                      className="px-2 py-0.5 rounded-[2px] bg-[#D97850] hover:bg-[#BE603D] text-[#F8F6F0] font-mono text-[10px] font-semibold"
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
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-[#171717]">Nutrition Today</h2>
            {nutrition.dateLabel && (
              <span className="font-mono text-[11px] font-medium text-[#68645F] tabular-nums">
                · {nutrition.dateLabel}
              </span>
            )}
          </div>
          <Link to="/nutrition" className="text-[12px] font-semibold text-[#171717] underline decoration-[#D97850] underline-offset-4 hover:text-[#BE603D] transition-colors">
            Open planner →
          </Link>
        </div>

        {nutrition.calories === 0 && nutrition.lastLoggedSummary && (
          <Link
            to="/nutrition"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-[4px] bg-[#F1EEE6] border border-[#DED9D0] text-[11.5px] text-[#68645F] hover:border-[#D97850] transition-colors"
          >
            <span>No meals logged yet today</span>
            <span className="text-[#171717] font-mono font-medium tabular-nums">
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
              className="rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] p-4 hover:border-[#D97850] hover:bg-[#F1EEE6] transition-colors group flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.04em] font-medium text-[#68645F]">
                  <span
                    className={`material-symbols-outlined text-[15px] ${card.accentText}`}
                    aria-hidden="true"
                  >
                    {card.icon}
                  </span>
                  <span>{card.label}</span>
                </span>
                <span className={`font-mono text-[11px] font-semibold tabular-nums ${card.accentText}`}>
                  {card.pct}%
                </span>
              </div>

              <div>
                <p className="text-xl font-bold text-[#171717] tabular-nums leading-tight">
                  {card.value}
                </p>
                <p className="font-mono text-[11px] text-[#68645F] tabular-nums">{card.target}</p>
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
                    <stop offset="0%" stopColor={card.color} stopOpacity="0.18" />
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
