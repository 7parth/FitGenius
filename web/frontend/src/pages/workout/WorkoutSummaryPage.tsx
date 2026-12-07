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
    <div className="max-w-3xl mx-auto space-y-6 py-4 pb-16">
      {/* Celebratory Summary Bento Card */}
      <section className="relative overflow-hidden rounded-2xl bg-surface-container-low p-8 text-center shadow-2xl border border-primary/25">
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 bg-primary/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-secondary flex items-center justify-center mx-auto shadow-[0_0_24px_rgba(0,240,255,0.35)]">
            <span
              className="material-symbols-outlined text-3xl text-on-primary"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              emoji_events
            </span>
          </div>

          <span className="inline-block px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-label-sm font-semibold uppercase tracking-wider">
            Session Complete
          </span>

          <h1 className="font-display text-display-lg text-on-surface">Workout Completed!</h1>
          <p className="text-body-lg text-on-surface-variant">{session.name}</p>

          {session.points_earned > 0 && (
            <div className="pt-1">
              <span className="inline-flex items-center gap-2 bg-primary-container text-on-primary-container px-4 py-2 rounded-full text-label-lg font-bold border border-primary/30 tabular-nums">
                <span className="material-symbols-outlined text-base" aria-hidden="true">bolt</span>
                <span>+{session.points_earned} XP Earned</span>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 5 Summary KPI Tiles (Matches Stitch Workout Summary Bento) */}
      <section
        aria-label="Workout session totals"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums"
      >
        <SummaryTile
          icon="fitness_center"
          label="Total Volume"
          value={`${Math.round(session.total_volume_kg ?? 0).toLocaleString()} kg`}
          accent="text-secondary"
        />
        <SummaryTile
          icon="timer"
          label="Duration"
          value={formatDuration(session.duration_seconds ?? 0)}
          accent="text-primary"
        />
        <SummaryTile
          icon="local_fire_department"
          label="Calories"
          value={`${Math.round(session.total_calories ?? 0)} kcal`}
          accent="text-warning"
        />
        <SummaryTile
          icon="bolt"
          label="XP Earned"
          value={`+${session.points_earned ?? 0} XP`}
          accent="text-primary"
        />
        <SummaryTile
          icon="task_alt"
          label="Sets Logged"
          value={String(totalSets)}
          accent="text-tertiary"
        />
      </section>

      {/* Movement Breakdown */}
      {exercises.length > 0 && (
        <section className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-on-surface">Exercise Breakdown</h2>
            <span className="text-label-sm font-semibold text-primary">
              {exercises.length} Exercises
            </span>
          </div>

          <div className="divide-y divide-outline-variant/20">
            {exercises.map((se: any) => {
              const sets = se.performances ?? []
              const maxWeight = sets.reduce(
                (m: number, p: any) => Math.max(m, p.weight_kg ?? 0),
                0,
              )

              return (
                <div key={se.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
                    <div>
                      <p className="text-title-md text-on-surface">{se.exercise?.name}</p>
                      <p className="text-body-sm text-on-surface-variant tabular-nums">
                        {sets.length} sets completed · {se.rest_seconds}s rest intervals
                      </p>
                    </div>
                  </div>
                  {maxWeight > 0 && (
                    <span className="font-mono text-label-sm text-primary font-semibold bg-surface-container px-2.5 py-1 rounded-lg border border-outline-variant/20 tabular-nums">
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
          className="flex-1 py-3.5 px-5 rounded-xl bg-primary text-on-primary font-bold text-label-lg flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,240,255,0.28)] hover:brightness-110 transition-all"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">refresh</span>
          <span>Plan Next Workout</span>
        </Link>
        <Link
          to="/progress"
          className="flex-1 py-3.5 px-5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-semibold text-label-lg transition-colors flex items-center justify-center gap-2"
        >
          <span>View Progress</span>
          <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_forward</span>
        </Link>
        <Link
          to="/dashboard"
          className="py-3.5 px-5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface font-medium text-label-lg text-center transition-colors"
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
    <article className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 text-center space-y-1">
      <span className={`material-symbols-outlined text-xl block mx-auto ${accent}`} aria-hidden="true">
        {icon}
      </span>
      <p className="font-display text-headline-md text-on-surface font-bold">{value}</p>
      <p className="text-label-sm text-on-surface-variant uppercase">{label}</p>
    </article>
  )
}
