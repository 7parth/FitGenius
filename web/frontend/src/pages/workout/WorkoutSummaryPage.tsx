import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatDuration } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

export default function WorkoutSummaryPage() {
  const { sessionId } = useParams<{ sessionId: string }>()

  const { data: session, isLoading } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => api.get(`/workouts/sessions/${sessionId}`).then((r) => r.data),
    enabled: !!sessionId,
  })

  if (isLoading || !session) {
    return (
      <div className="flex justify-center items-center py-24" role="status">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const exercises = session.exercises ?? []
  const totalSets = exercises.reduce(
    (acc: number, se: any) => acc + (se.performances?.length ?? 0),
    0,
  )

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-4 pb-16 text-[#1C1B1B]">
      {/* Celebratory Summary Editorial Dark Hero Card */}
      <section className="relative overflow-hidden rounded-[6px] bg-[#141413] p-8 text-center border border-[#141413] text-[#FAF9F5]">
        <div className="relative z-10 space-y-3">
          <div className="w-16 h-16 rounded-[6px] bg-[#D97757] flex items-center justify-center mx-auto">
            <span
              className="material-symbols-outlined text-3xl text-[#FAF9F5]"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              emoji_events
            </span>
          </div>

          <span className="inline-block px-3 py-1 rounded-[4px] bg-[#FAF9F5]/10 border border-[#FAF9F5]/15 text-[#E3DACC] font-mono text-[11px] font-medium uppercase tracking-wider">
            Session Complete
          </span>

          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#FAF9F5]">Workout Completed!</h1>
          <p className="text-base text-[#E3DACC]">{session.name}</p>

          {session.points_earned > 0 && (
            <div className="pt-1">
              <span className="inline-flex items-center gap-2 bg-[#D97757] text-[#FAF9F5] px-4 py-2 rounded-[4px] font-mono text-sm font-medium tabular-nums">
                <span className="material-symbols-outlined text-base" aria-hidden="true">bolt</span>
                <span>+{session.points_earned} XP Earned</span>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 5 Summary KPI Tiles */}
      <section
        aria-label="Workout session totals"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums"
      >
        <SummaryTile
          icon="fitness_center"
          label="Total Volume"
          value={`${Math.round(session.total_volume_kg ?? 0).toLocaleString()} kg`}
          accent="text-[#2D6A4F]"
        />
        <SummaryTile
          icon="timer"
          label="Duration"
          value={formatDuration(session.duration_seconds ?? 0)}
          accent="text-[#1D3557]"
        />
        <SummaryTile
          icon="local_fire_department"
          label="Calories"
          value={`${Math.round(session.total_calories ?? 0)} kcal`}
          accent="text-[#9E472A]"
        />
        <SummaryTile
          icon="bolt"
          label="XP Earned"
          value={`+${session.points_earned ?? 0} XP`}
          accent="text-[#141413]"
        />
        <SummaryTile
          icon="task_alt"
          label="Sets Logged"
          value={String(totalSets)}
          accent="text-[#6C584C]"
        />
      </section>

      {/* Movement Breakdown */}
      {exercises.length > 0 && (
        <section className="p-6 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#141413]">Exercise Breakdown</h2>
            <span className="font-mono text-xs font-medium text-[#9E472A]">
              {exercises.length} Exercises
            </span>
          </div>

          <div className="divide-y divide-[#E8E6DC]">
            {exercises.map((se: any) => {
              const sets = se.performances ?? []
              const maxWeight = sets.reduce(
                (m: number, p: any) => Math.max(m, p.weight_kg ?? 0),
                0,
              )

              return (
                <div key={se.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-[#2D6A4F]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[#141413]">{se.exercise?.name}</p>
                      <p className="font-mono text-xs text-[#5E5F5C] tabular-nums">
                        {sets.length} sets completed · {se.rest_seconds}s rest intervals
                      </p>
                    </div>
                  </div>
                  {maxWeight > 0 && (
                    <span className="font-mono text-xs text-[#141413] font-medium bg-[#FDF8F7] px-2.5 py-1 rounded-[4px] border border-[#C7C7C0] tabular-nums">
                      {maxWeight} kg max
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Navigation CTAs */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Link
          to="/workout/recommend"
          className="flex-1 py-3.5 px-5 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <span className="material-symbols-outlined text-lg text-[#D97757]" aria-hidden="true">refresh</span>
          <span>Plan Next Workout</span>
        </Link>
        <Link
          to="/progress"
          className="flex-1 py-3.5 px-5 rounded-[2px] border border-[#C7C7C0] bg-[#FDF8F7] hover:bg-[#E3DACC] text-[#141413] font-medium text-sm transition-colors flex items-center justify-center gap-2"
        >
          <span>View Progress</span>
          <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_forward</span>
        </Link>
        <Link
          to="/dashboard"
          className="py-3.5 px-5 rounded-[2px] border border-[#E8E6DC] bg-[#F0EEE6] hover:bg-[#E3DACC] text-[#464742] hover:text-[#141413] font-medium text-sm text-center transition-colors"
        >
          Dashboard
        </Link>
      </div>
    </div>
  )
}

function SummaryTile({
  icon,
  label,
  value,
  accent,
}: {
  icon: string
  label: string
  value: string
  accent: string
}) {
  return (
    <article className="p-4 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] text-center space-y-1">
      <span className={`material-symbols-outlined text-xl block mx-auto ${accent}`} aria-hidden="true">
        {icon}
      </span>
      <p className="font-mono text-lg text-[#141413] font-semibold">{value}</p>
      <p className="font-mono text-[11px] text-[#5E5F5C] uppercase">{label}</p>
    </article>
  )
}
