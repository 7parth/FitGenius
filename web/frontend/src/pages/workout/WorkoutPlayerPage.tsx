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
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-16 space-y-6 text-[#1C1B1B]">
      {/* Live Session Player Header Card */}
      <header className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-[6px] bg-[#141413] text-[#D97757] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">fitness_center</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-[4px] bg-[#E8F2EC] border border-[#2D6A4F]/30 text-[#2D6A4F] font-mono text-[11px] font-medium uppercase tracking-wide">
                LIVE SESSION
              </span>
              <span className="font-mono text-xs text-[#5E5F5C]">
                {exercises.length} exercises
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-[#141413] mt-1">{session.name}</h1>
          </div>
        </div>

        {/* Elapsed Timer */}
        <div className="flex items-center gap-3 self-start md:self-auto bg-[#FDF8F7] px-4 py-2.5 rounded-[4px] border border-[#C7C7C0] tabular-nums">
          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" aria-hidden="true" />
          <span className="font-mono text-xl font-semibold text-[#141413]">
            {formatDuration(elapsed)}
          </span>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="p-1.5 rounded-[2px] bg-[#F0EEE6] hover:bg-[#E3DACC] text-[#141413] transition-colors"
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
              className={`rounded-[6px] transition-colors duration-200 overflow-hidden border ${
                isActive
                  ? 'bg-[#FDF8F7] border-[#D97757]'
                  : 'bg-[#F0EEE6] border-[#E8E6DC] hover:border-[#C7C7C0]'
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
                    className={`w-10 h-10 rounded-[4px] flex items-center justify-center font-mono text-sm font-semibold shrink-0 ${
                      isDone
                        ? 'bg-[#E8F2EC] text-[#2D6A4F] border border-[#2D6A4F]/30'
                        : isActive
                        ? 'bg-[#141413] text-[#FAF9F5]'
                        : 'bg-[#E3DACC] text-[#464742]'
                    }`}
                  >
                    {isDone ? '✓' : idx + 1}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-[#141413] truncate">
                      {se.exercise?.name}
                    </h3>
                    <p className="font-mono text-xs text-[#5E5F5C] mt-0.5 tabular-nums">
                      {se.planned_sets} sets ×{' '}
                      {se.planned_reps ? `${se.planned_reps} reps` : `${se.planned_duration_seconds}s`} ·
                      Rest: {se.rest_seconds}s
                      {se.is_substituted ? ' · Swapped' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-[4px] font-mono text-xs font-medium tabular-nums ${
                      isDone
                        ? 'bg-[#E8F2EC] text-[#2D6A4F]'
                        : 'bg-[#E3DACC] text-[#464742]'
                    }`}
                  >
                    {doneCount} / {totalSets} Sets
                  </span>
                  <span className="material-symbols-outlined text-[#5E5F5C]" aria-hidden="true">
                    {isActive ? 'expand_less' : 'expand_more'}
                  </span>
                </div>
              </button>

              {/* Expanded Set Matrix & Tools */}
              {isActive && (
                <div className="px-5 pb-5 space-y-3 pt-3 border-t border-[#E8E6DC]">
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-[#C7C7C0] bg-[#FAF9F5] hover:bg-[#E3DACC] text-xs font-medium text-[#141413]"
                    >
                      <span className="material-symbols-outlined text-base text-[#9E472A]" aria-hidden="true">
                        swap_horiz
                      </span>
                      <span>{isSwapping ? 'Close alternatives' : 'Swap Exercise'}</span>
                    </button>

                    {se.exercise?.supports_pose_analysis && (
                      <Link
                        to="/workout/pose"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] text-xs font-medium"
                      >
                        <span className="material-symbols-outlined text-sm text-[#D97757]" aria-hidden="true">videocam</span>
                        <span>Open Pose Tracker</span>
                      </Link>
                    )}
                  </div>

                  {/* Swap Exercise Drawer */}
                  {isSwapping && (
                    <div className="rounded-[4px] bg-[#F0EEE6] border border-[#E8E6DC] p-3 space-y-2">
                      <p className="font-mono text-[11px] text-[#5E5F5C] uppercase font-medium">
                        Select replacement exercise
                      </p>
                      {alternativesQuery.isLoading ? (
                        <p className="text-xs text-[#5E5F5C]">Loading alternatives…</p>
                      ) : !alternativesQuery.data?.length ? (
                        <p className="text-xs text-[#5E5F5C]">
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
                              className="px-3 py-1.5 rounded-[2px] bg-[#FAF9F5] hover:bg-[#E3DACC] hover:border-[#D97757] border border-[#C7C7C0] text-xs text-[#141413]"
                            >
                              {alt.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Column Headers */}
                  <div className="grid grid-cols-12 gap-2 text-[#5E5F5C] font-mono text-[11px] uppercase tracking-wider px-3">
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
                        className={`grid grid-cols-12 items-center gap-2 p-3 rounded-[4px] transition-colors ${
                          isLogged
                            ? 'bg-[#E8F2EC] border border-[#2D6A4F]/30'
                            : 'bg-[#FAF9F5] border border-[#E8E6DC]'
                        }`}
                      >
                        <span className="col-span-2 font-mono text-xs text-[#141413] font-semibold">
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
                            className="w-full px-3 py-1.5 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] text-xs font-mono border border-[#C7C7C0] focus:outline-none focus:border-[#D97757]"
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
                            className="w-full px-3 py-1.5 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] text-xs font-mono border border-[#C7C7C0] focus:outline-none focus:border-[#D97757]"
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
                            className="w-full px-2 py-1.5 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] text-xs font-mono border border-[#C7C7C0] focus:outline-none focus:border-[#D97757]"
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
                            <span className="inline-flex items-center gap-1 text-[#2D6A4F] text-xs font-medium">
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
                              className="px-3 py-1.5 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] text-xs font-medium transition-colors"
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
                      className="w-full py-2.5 rounded-[2px] border border-[#C7C7C0] bg-[#F0EEE6] hover:bg-[#E3DACC] text-[#141413] font-medium text-xs transition-colors flex items-center justify-center gap-1.5 mt-2"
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
          className="w-full sm:w-auto px-5 py-3 rounded-[2px] bg-[#FFDAD6] border border-[#BA1A1A]/30 text-[#93000A] hover:bg-[#BA1A1A] hover:text-[#FFFFFF] transition-colors text-sm font-medium flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">stop</span>
          <span>Abandon Session</span>
        </button>

        <button
          type="button"
          onClick={() => completeMutation.mutate()}
          disabled={completeMutation.isPending}
          className="flex-1 w-full py-3.5 px-6 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] font-medium text-base flex items-center justify-center gap-2 transition-colors"
        >
          <span className="material-symbols-outlined text-xl text-[#D97757]" aria-hidden="true">
            check_circle
          </span>
          <span>{completeMutation.isPending ? 'Completing…' : 'Complete Workout Protocol'}</span>
        </button>
      </footer>
    </div>
  )
}
