import { refreshWorkoutProgress } from '@/lib/refreshWorkoutProgress'
import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { formatDuration } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'

interface AlternativeExercise {
  id: string
  name: string
  category: string
  difficulty: string
}

export default function WorkoutPlayerPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [activeExIdx, setActiveExIdx] = useState(0)
  const [setInputs, setSetInputs] = useState<Record<string, { reps: string; weight: string; rpe: string }>>({})
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(true)
  const [swapForSeId, setSwapForSeId] = useState<string | null>(null)
  const [swapExerciseId, setSwapExerciseId] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const { data: session, isLoading } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => api.get(`/workouts/sessions/${sessionId}`).then((r) => r.data),
    enabled: !!sessionId,
  })

  const alternativesQuery = useQuery<AlternativeExercise[]>({
    queryKey: ['exercise-alternatives', swapExerciseId],
    queryFn: () => api.get(`/exercises/${swapExerciseId}/alternatives`).then((r) => r.data),
    enabled: !!swapExerciseId,
  })

  useEffect(() => {
    if (running) {
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000)
    } else if (timerRef.current) {
      clearInterval(timerRef.current)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [running])

  const logSetMutation = useMutation({
    mutationFn: ({ seId, body }: { seId: string; body: object }) =>
      api.post(`/workouts/sessions/${sessionId}/exercises/${seId}/log`, body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['session', sessionId] })
      toast.success('Set logged.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const swapMutation = useMutation({
    mutationFn: ({ seId, newExerciseId }: { seId: string; newExerciseId: string }) =>
      api
        .post(`/workouts/sessions/${sessionId}/swap`, {
          session_exercise_id: seId,
          new_exercise_id: newExerciseId,
        })
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['session', sessionId] })
      setSwapForSeId(null)
      setSwapExerciseId(null)
      toast.success('Exercise swapped.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const completeMutation = useMutation({
    mutationFn: () => api.post(`/workouts/sessions/${sessionId}/complete`).then((r) => r.data),
    onSuccess: () => {
      refreshWorkoutProgress(qc)
      toast.success('Workout complete! Loading summary...')
      navigate(`/workout/summary/${sessionId}`, { replace: true })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const abandonMutation = useMutation({
    mutationFn: () => api.post(`/workouts/sessions/${sessionId}/abandon`).then((r) => r.data),
    onSuccess: () => {
      toast.info('Workout ended. Logged sets are saved.')
      navigate('/dashboard', { replace: true })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  if (isLoading || !session) {
    return (
      <div className="flex justify-center items-center py-24" role="status">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const exercises = session.exercises ?? []

  const logSet = (seId: string, setNum: number) => {
    const inputs = setInputs[`${seId}-${setNum}`] ?? { reps: '', weight: '', rpe: '' }
    logSetMutation.mutate({
      seId,
      body: {
        set_number: setNum,
        reps_completed: inputs.reps ? parseInt(inputs.reps, 10) : undefined,
        weight_kg: inputs.weight ? parseFloat(inputs.weight) : undefined,
        rpe: inputs.rpe ? parseInt(inputs.rpe, 10) : undefined,
      },
    })
  }

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-16 space-y-6">
      {/* Live Session Player Header Card */}
      <header className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">fitness_center</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-label-sm font-semibold uppercase tracking-wide">
                LIVE SESSION
              </span>
              <span className="text-label-sm text-on-surface-variant">
                {exercises.length} exercises
              </span>
            </div>
            <h1 className="font-display text-headline-lg text-on-surface mt-1">{session.name}</h1>
          </div>
        </div>

        {/* Elapsed Timer */}
        <div className="flex items-center gap-3 self-start md:self-auto bg-surface-container px-4 py-2.5 rounded-xl border border-outline-variant/30 tabular-nums">
          <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" aria-hidden="true" />
          <span className="font-display text-headline-md text-primary font-mono">
            {formatDuration(elapsed)}
          </span>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface transition-colors"
            title={running ? 'Pause Timer' : 'Resume Timer'}
            aria-label={running ? 'Pause timer' : 'Resume timer'}
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              {running ? 'pause' : 'play_arrow'}
            </span>
          </button>
        </div>
      </header>

      {/* Collapsible Exercise Cards & Set Matrix */}
      <div className="flex flex-col gap-3" role="list" aria-label="Session exercises">
        {exercises.map((se: any, idx: number) => {
          const isActive = idx === activeExIdx
          const doneCount = (se.performances ?? []).length
          const totalSets = se.planned_sets
          const isDone = doneCount >= totalSets
          const isSwapping = swapForSeId === se.id

          return (
            <article
              key={se.id}
              role="listitem"
              className={`rounded-2xl transition-all duration-200 overflow-hidden border ${
                isActive
                  ? 'bg-surface-container-low border-primary/45 shadow-[0_4px_24px_rgba(0,240,255,0.12)]'
                  : 'bg-surface-container-low/80 border-outline-variant/25 hover:border-outline-variant/50'
              }`}
            >
              {/* Accordion Trigger */}
              <button
                type="button"
                className="w-full flex items-center justify-between p-5 text-left transition-colors"
                onClick={() => setActiveExIdx(idx)}
                aria-expanded={isActive}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-sm font-bold shrink-0 ${
                      isDone
                        ? 'bg-secondary-container text-on-secondary-container'
                        : isActive
                        ? 'bg-primary text-on-primary shadow-[0_0_12px_rgba(0,240,255,0.35)]'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {isDone ? '✓' : idx + 1}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-headline text-title-lg text-on-surface truncate">
                      {se.exercise?.name}
                    </h3>
                    <p className="text-body-sm text-on-surface-variant mt-0.5 tabular-nums">
                      {se.planned_sets} sets ×{' '}
                      {se.planned_reps ? `${se.planned_reps} reps` : `${se.planned_duration_seconds}s`} ·
                      Rest: {se.rest_seconds}s
                      {se.is_substituted ? ' · Swapped' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-full text-label-sm font-semibold tabular-nums ${
                      isDone
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {doneCount} / {totalSets} Sets
                  </span>
                  <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">
                    {isActive ? 'expand_less' : 'expand_more'}
                  </span>
                </div>
              </button>

              {/* Expanded Set Matrix & Tools */}
              {isActive && (
                <div className="px-5 pb-5 space-y-3 pt-3 border-t border-outline-variant/25">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isSwapping) {
                          setSwapForSeId(null)
                          setSwapExerciseId(null)
                        } else {
                          setSwapForSeId(se.id)
                          setSwapExerciseId(se.exercise_id)
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-label-sm font-medium text-on-surface"
                    >
                      <span className="material-symbols-outlined text-base text-primary" aria-hidden="true">
                        swap_horiz
                      </span>
                      <span>{isSwapping ? 'Close alternatives' : 'Swap Exercise'}</span>
                    </button>

                    {se.exercise?.supports_pose_analysis && (
                      <Link
                        to="/workout/pose"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-container text-on-primary-container text-label-sm font-medium"
                      >
                        <span className="material-symbols-outlined text-sm" aria-hidden="true">videocam</span>
                        <span>Open Pose Tracker</span>
                      </Link>
                    )}
                  </div>

                  {/* Swap Exercise Drawer */}
                  {isSwapping && (
                    <div className="rounded-xl bg-surface-container border border-outline-variant/30 p-3 space-y-2">
                      <p className="text-label-sm text-on-surface-variant uppercase font-medium">
                        Select replacement exercise
                      </p>
                      {alternativesQuery.isLoading ? (
                        <p className="text-body-sm text-on-surface-variant">Loading alternatives…</p>
                      ) : !alternativesQuery.data?.length ? (
                        <p className="text-body-sm text-on-surface-variant">
                          No direct alternatives found for this exercise.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {alternativesQuery.data.map((alt) => (
                            <button
                              key={alt.id}
                              type="button"
                              disabled={swapMutation.isPending}
                              onClick={() =>
                                swapMutation.mutate({ seId: se.id, newExerciseId: alt.id })
                              }
                              className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:border-primary/40 border border-outline-variant/25 text-body-sm text-on-surface"
                            >
                              {alt.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Column Headers */}
                  <div className="grid grid-cols-12 gap-2 text-on-surface-variant text-label-sm uppercase tracking-wider px-3">
                    <span className="col-span-2">Set #</span>
                    <span className="col-span-3">Reps</span>
                    <span className="col-span-3">Weight kg</span>
                    <span className="col-span-2">RPE 1-10</span>
                    <span className="col-span-2 text-right">Status</span>
                  </div>

                  {Array.from({ length: totalSets }, (_, i) => i + 1).map((setNum) => {
                    const key = `${se.id}-${setNum}`
                    const inputs = setInputs[key] ?? { reps: '', weight: '', rpe: '' }
                    const isLogged = (se.performances ?? []).some((p: any) => p.set_number === setNum)

                    return (
                      <div
                        key={setNum}
                        className={`grid grid-cols-12 items-center gap-2 p-3 rounded-xl transition-colors ${
                          isLogged
                            ? 'bg-secondary-container/30 border border-secondary/30'
                            : 'bg-surface-container border border-outline-variant/25'
                        }`}
                      >
                        <span className="col-span-2 font-mono text-body-sm text-on-surface font-semibold">
                          Set {setNum}
                        </span>

                        <div className="col-span-3">
                          <input
                            type="number"
                            aria-label={`Set ${setNum} actual reps`}
                            placeholder={se.planned_reps ? String(se.planned_reps) : 'Reps'}
                            value={inputs.reps}
                            onChange={(e) =>
                              setSetInputs((prev) => ({
                                ...prev,
                                [key]: { ...inputs, reps: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface text-body-sm font-mono border border-outline-variant/30 focus:outline-none focus:ring-1 focus:ring-primary"
                            disabled={isLogged}
                          />
                        </div>

                        <div className="col-span-3">
                          <input
                            type="number"
                            aria-label={`Set ${setNum} weight in kg`}
                            placeholder="kg"
                            value={inputs.weight}
                            onChange={(e) =>
                              setSetInputs((prev) => ({
                                ...prev,
                                [key]: { ...inputs, weight: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface text-body-sm font-mono border border-outline-variant/30 focus:outline-none focus:ring-1 focus:ring-primary"
                            disabled={isLogged}
                          />
                        </div>

                        <div className="col-span-2">
                          <select
                            aria-label={`Set ${setNum} RPE`}
                            value={inputs.rpe}
                            onChange={(e) =>
                              setSetInputs((prev) => ({
                                ...prev,
                                [key]: { ...inputs, rpe: e.target.value },
                              }))
                            }
                            className="w-full px-2 py-1.5 rounded-lg bg-surface-container-high text-on-surface text-body-sm font-mono border border-outline-variant/30 focus:outline-none focus:ring-1 focus:ring-primary"
                            disabled={isLogged}
                          >
                            <option value="">RPE</option>
                            {[6, 7, 8, 9, 10].map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-2 flex justify-end">
                          {isLogged ? (
                            <span className="inline-flex items-center gap-1 text-secondary text-label-sm font-semibold">
                              <span className="material-symbols-outlined text-base" aria-hidden="true">
                                check_circle
                              </span>
                              Done
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => logSet(se.id, setNum)}
                              disabled={logSetMutation.isPending}
                              className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-label-sm font-bold hover:brightness-110 transition-all"
                            >
                              Log
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}

                  {idx < exercises.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setActiveExIdx(idx + 1)}
                      className="w-full py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-primary font-medium text-label-lg transition-colors flex items-center justify-center gap-1.5 mt-2"
                    >
                      <span>Next Exercise: {exercises[idx + 1]?.exercise?.name}</span>
                      <span className="material-symbols-outlined text-base" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  )}
                </div>
              )}
            </article>
          )
        })}
      </div>

      {/* Footer Session Controls */}
      <footer className="flex flex-col sm:flex-row items-center gap-4 pt-2">
        <button
          type="button"
          onClick={() => {
            if (window.confirm('End this workout session now? Logged sets remain saved.')) {
              abandonMutation.mutate()
            }
          }}
          className="w-full sm:w-auto px-5 py-3 rounded-xl bg-surface-container-low border border-outline-variant/30 text-on-error hover:bg-error-container/50 transition-colors text-label-lg font-medium flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">stop</span>
          <span>Abandon Session</span>
        </button>

        <button
          type="button"
          onClick={() => completeMutation.mutate()}
          disabled={completeMutation.isPending}
          className="flex-1 w-full py-3.5 px-6 rounded-xl bg-primary text-on-primary font-bold text-title-lg flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(0,240,255,0.28)] hover:brightness-110 transition-all"
        >
          <span className="material-symbols-outlined text-2xl font-bold" aria-hidden="true">
            check_circle
          </span>
          <span>{completeMutation.isPending ? 'Completing…' : 'Complete Workout Protocol'}</span>
        </button>
      </footer>
    </div>
  )
}
