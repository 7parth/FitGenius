import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'

type TrainingGoal = 'weight_loss' | 'muscle_gain' | 'endurance' | 'flexibility'
type FitnessLevel = 'beginner' | 'intermediate' | 'advanced'

interface RecommendedExercise {
  exercise_id: string
  name: string
  category: string
  difficulty: string
  sets: number
  reps: number | null
  duration_seconds: number | null
  rest_seconds: number
  supports_pose_analysis: boolean
}

const GOALS: { value: TrainingGoal; label: string; fit: string }[] = [
  { value: 'muscle_gain', label: 'Muscle Gain', fit: 'Strength' },
  { value: 'weight_loss', label: 'Weight Loss', fit: 'HIIT' },
  { value: 'endurance', label: 'Endurance', fit: 'Cardio' },
  { value: 'flexibility', label: 'Flexibility', fit: 'Mobility' },
]

const MUSCLE_TARGETS: { label: string; key: string }[] = [
  { label: 'Chest', key: 'chest' },
  { label: 'Back / Lats', key: 'lats' },
  { label: 'Shoulders', key: 'shoulders' },
  { label: 'Quadriceps', key: 'quadriceps' },
  { label: 'Hamstrings', key: 'hamstrings' },
  { label: 'Triceps', key: 'triceps' },
  { label: 'Biceps', key: 'biceps' },
  { label: 'Core', key: 'core' },
]

const STAGES: { key: string; label: string }[] = [
  { key: 'rule_based', label: 'Rule-Based' },
  { key: 'content_based', label: 'Content-Based' },
  { key: 'ml_hybrid', label: 'ML Hybrid' },
]

export default function RecommendationPage() {
  const navigate = useNavigate()
  const [goal, setGoal] = useState<TrainingGoal>('muscle_gain')
  const [duration, setDuration] = useState(45)
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevel>('intermediate')
  const [equipment, setEquipment] = useState({
    barbell: true,
    dumbbells: true,
    cables: true,
    bodyweight: true,
  })
  const [selectedMuscles, setSelectedMuscles] = useState<string[]>([
    'chest',
    'shoulders',
    'triceps',
    'core',
  ])
  const [poseOnlyFilter, setPoseOnlyFilter] = useState(false)
  const [feedbackGiven, setFeedbackGiven] = useState<'liked' | 'disliked' | null>(null)

  const availableEquipment = Object.entries(equipment)
    .filter(([, available]) => available)
    .map(([name]) => name)

  const { data: recommendation, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['recommendation', goal, duration, fitnessLevel, availableEquipment, selectedMuscles],
    queryFn: () =>
      api
        .post('/recommendations/generate', {
          primary_goal: goal,
          fitness_level: fitnessLevel,
          available_equipment: availableEquipment,
          target_duration_minutes: duration,
          target_muscles: selectedMuscles,
        })
        .then((r) => r.data),
    staleTime: 0,
  })

  const feedbackMutation = useMutation({
    mutationFn: ({ is_accepted, rating }: { is_accepted: boolean; rating?: string }) =>
      api.post('/recommendations/feedback', {
        recommendation_id: recommendation?.id,
        is_accepted,
        rating,
      }),
    onSuccess: (_, vars) => {
      setFeedbackGiven(vars.is_accepted ? 'liked' : 'disliked')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const allExercises: RecommendedExercise[] = recommendation?.payload?.exercises ?? []
  const exercises = poseOnlyFilter
    ? allExercises.filter((ex) => ex.supports_pose_analysis)
    : allExercises

  const startMutation = useMutation({
    mutationFn: () =>
      api
        .post('/workouts/sessions/start', {
          name: `${GOALS.find((item) => item.value === goal)?.label ?? 'Personalized'} Workout`,
          exercises: exercises.map((exercise) => ({
            exercise_id: exercise.exercise_id,
            sets: exercise.sets,
            reps: exercise.reps ?? undefined,
            duration_seconds: exercise.duration_seconds ?? undefined,
            rest_seconds: exercise.rest_seconds,
          })),
        })
        .then((r) => r.data),
    onSuccess: (session) => {
      feedbackMutation.mutate({ is_accepted: true, rating: 'just_right' })
      navigate(`/workout/session/${session.id}`)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const toggleMuscle = (key: string) => {
    setSelectedMuscles((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    )
  }

  const activeStage = recommendation?.stage ?? 'rule_based'
  const fatigueLevel = recommendation?.payload?.adjustments?.fatigue_level as string | undefined
  const fatigueColor =
    fatigueLevel === 'RECOVERY'
      ? 'bg-error-container text-on-error-container'
      : fatigueLevel === 'REDUCED'
      ? 'bg-warning-container text-on-warning-container'
      : 'bg-secondary-container text-on-secondary-container'

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-label-sm uppercase tracking-wider text-primary font-semibold">
            Workouts &amp; AI Planner
          </p>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface mt-1">
            Your Workout Plan
          </h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Configure your training focus, equipment, and duration, or filter for pose-supported exercises.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPoseOnlyFilter((v) => !v)}
            aria-pressed={poseOnlyFilter}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-label-lg font-medium transition-all ${
              poseOnlyFilter
                ? 'bg-primary-container text-on-primary-container border-primary/40'
                : 'bg-surface-container-low text-on-surface-variant border-outline-variant/30 hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              accessibility_new
            </span>
            <span>Pose-supported only</span>
          </button>

          <Link
            to="/exercises"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/30 text-on-surface text-label-lg font-medium"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">menu_book</span>
            <span>Browse All Exercises</span>
          </Link>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Preferences & Filter Card */}
        <section
          aria-label="Workout preferences"
          className="w-full lg:w-[370px] shrink-0 rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5 shadow-lg"
        >
          <div>
            <h2 className="font-headline text-title-lg text-on-surface">Generate Personalized Plan</h2>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              Adjusted automatically from your recovery telemetry and accessibility settings.
            </p>
          </div>

          {/* Primary Goal */}
          <div className="space-y-2">
            <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-medium block">
              Primary Goal
            </span>
            <div className="grid grid-cols-2 gap-2">
              {GOALS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setGoal(g.value)}
                  className={`flex flex-col items-start px-3 py-2.5 rounded-xl border text-left transition-all ${
                    goal === g.value
                      ? 'bg-primary-container text-on-primary-container border-primary/50'
                      : 'bg-surface-container border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="text-label-lg font-semibold">{g.label}</span>
                  <span className="text-[11px] opacity-80">{g.fit}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty & Duration */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rec-difficulty" className="text-label-sm uppercase tracking-wider text-on-surface-variant block mb-1.5">
                Difficulty
              </label>
              <select
                id="rec-difficulty"
                value={fitnessLevel}
                onChange={(e) => setFitnessLevel(e.target.value as FitnessLevel)}
                className="w-full rounded-xl bg-surface-container border border-outline-variant/35 px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label htmlFor="rec-duration" className="text-label-sm uppercase tracking-wider text-on-surface-variant block mb-1.5">
                Duration: <strong className="text-primary">{duration}m</strong>
              </label>
              <input
                id="rec-duration"
                type="range"
                min={20}
                max={90}
                step={5}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full mt-2 accent-primary cursor-pointer"
              />
            </div>
          </div>

          {/* Muscle Groups */}
          <div className="space-y-2">
            <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-medium block">
              Target Muscle Groups ({selectedMuscles.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_TARGETS.map((m) => {
                const active = selectedMuscles.includes(m.key)
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMuscle(m.key)}
                    className={`px-2.5 py-1 rounded-full text-label-sm font-medium border transition-colors ${
                      active
                        ? 'bg-primary-container text-on-primary-container border-primary/40'
                        : 'bg-surface-container text-on-surface-variant border-outline-variant/25 hover:text-on-surface'
                    }`}
                  >
                    {m.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Equipment */}
          <div className="space-y-2">
            <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-medium block">
              Equipment Available
            </span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'barbell', label: 'Barbell' },
                { id: 'dumbbells', label: 'Dumbbells' },
                { id: 'cables', label: 'Cables' },
                { id: 'bodyweight', label: 'Bodyweight' },
              ].map((eq) => (
                <label
                  key={eq.id}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25 text-body-sm text-on-surface cursor-pointer hover:border-primary/40"
                >
                  <input
                    type="checkbox"
                    checked={(equipment as Record<string, boolean>)[eq.id]}
                    onChange={(e) => setEquipment({ ...equipment, [eq.id]: e.target.checked })}
                    className="accent-primary rounded"
                  />
                  <span>{eq.label}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="w-full py-3 px-4 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-primary/35 text-primary font-semibold text-label-lg flex items-center justify-center gap-2 transition-all disabled:opacity-60"
          >
            <span
              className={`material-symbols-outlined text-lg ${isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            >
              sync
            </span>
            <span>{isFetching ? 'Generating Plan…' : 'Regenerate Plan'}</span>
          </button>
        </section>

        {/* Right Plan Output */}
        <section className="flex-1 w-full flex flex-col gap-5">
          {/* Plan Summary Card */}
          <article className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5 shadow-lg">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="space-y-2">
                {/* Stage Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {STAGES.map((st) => (
                    <span
                      key={st.key}
                      className={`px-2.5 py-0.5 rounded-full text-label-sm font-medium ${
                        activeStage === st.key
                          ? 'bg-primary-container text-on-primary-container border border-primary/35 font-semibold'
                          : 'bg-surface-container text-on-surface-variant opacity-60'
                      }`}
                    >
                      {st.label}
                    </span>
                  ))}
                  {fatigueLevel && (
                    <span className={`px-2.5 py-0.5 rounded-full text-label-sm font-semibold ${fatigueColor}`}>
                      Fatigue: {fatigueLevel}
                    </span>
                  )}
                </div>

                <h2 className="font-headline text-headline-md text-on-surface">
                  Personalized workout plan
                </h2>
                <p className="text-body-md text-on-surface-variant">
                  {recommendation?.payload?.rationale || 'Your adaptive exercise plan tailored to your goals and profile.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => startMutation.mutate()}
                disabled={startMutation.isPending || isFetching || !exercises.length}
                className="shrink-0 px-6 py-3.5 rounded-xl bg-primary text-on-primary font-bold text-label-lg hover:brightness-110 active:scale-95 transition-all shadow-[0_0_20px_rgba(0,240,255,0.28)] inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">play_circle</span>
                <span>{startMutation.isPending ? 'Starting…' : 'Start Workout'}</span>
              </button>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-outline-variant/25 tabular-nums">
              <SummaryCell
                label="Estimated Time"
                value={`${recommendation?.payload?.estimated_duration_minutes ?? duration} min`}
              />
              <SummaryCell label="Exercises" value={`${exercises.length} movements`} />
              <SummaryCell
                label="Intensity Scale"
                value={
                  recommendation?.payload?.adjustments?.intensity_modifier != null
                    ? `${Math.round(recommendation.payload.adjustments.intensity_modifier * 100)}%`
                    : '100%'
                }
              />
              <SummaryCell
                label="Confidence"
                value={
                  recommendation?.confidence_score != null
                    ? `${Math.round(recommendation.confidence_score * 100)}%`
                    : '—'
                }
              />
            </div>

            {/* Feedback Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-body-sm text-on-surface-variant">
                Difficulty Calibration Feedback
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => feedbackMutation.mutate({ is_accepted: true, rating: 'just_right' })}
                  disabled={!recommendation?.id || feedbackMutation.isPending}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-label-sm font-medium transition-colors ${
                    feedbackGiven === 'liked'
                      ? 'bg-secondary-container text-on-secondary-container border-secondary/40'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant/30 hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">thumb_up</span>
                  <span>Good fit</span>
                </button>
                <button
                  type="button"
                  onClick={() => feedbackMutation.mutate({ is_accepted: false, rating: 'too_hard' })}
                  disabled={!recommendation?.id || feedbackMutation.isPending}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-label-sm font-medium transition-colors ${
                    feedbackGiven === 'disliked'
                      ? 'bg-error-container text-on-error-container border-on-error/40'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant/30 hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">thumb_down</span>
                  <span>Too intense</span>
                </button>
              </div>
            </div>
          </article>

          {/* Exercise List */}
          {isLoading ? (
            <div className="p-12 flex justify-center" role="status"><LoadingSpinner size="lg" /></div>
          ) : isError ? (
            <div className="rounded-2xl border border-on-error/30 bg-error-container/40 p-6 text-sm text-on-error-container" role="alert">
              <p>Unable to generate a workout plan: {getErrorMessage(error)}</p>
              <button type="button" onClick={() => refetch()} className="mt-3 underline font-semibold">
                Try again
              </button>
            </div>
          ) : exercises.length === 0 ? (
            <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-6 text-body-md text-on-surface-variant" role="status">
              No eligible exercises match your current preferences{poseOnlyFilter ? ' with Pose-supported filter enabled' : ''}. Try adjusting your equipment or filter toggle.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {exercises.map((ex, idx) => (
                <article
                  key={ex.exercise_id || idx}
                  className="rounded-2xl bg-surface-container-low border border-outline-variant/30 hover:border-primary/40 p-5 flex flex-col justify-between gap-4 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-primary-container text-on-primary-container font-mono font-bold text-xs flex items-center justify-center shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-headline text-title-md text-on-surface truncate">
                          {ex.name}
                        </h3>
                        <p className="text-label-sm text-on-surface-variant capitalize">
                          {ex.category} · <span className="text-secondary">{ex.difficulty}</span>
                        </p>
                      </div>
                    </div>

                    {ex.supports_pose_analysis && (
                      <Link
                        to="/workout/pose"
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-label-sm font-medium hover:brightness-110"
                      >
                        <span className="material-symbols-outlined text-xs" aria-hidden="true">videocam</span>
                        <span>Pose</span>
                      </Link>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                    <div className="p-2.5 rounded-xl bg-surface-container border border-outline-variant/20">
                      <span className="text-[10px] uppercase text-on-surface-variant block">Sets × Target</span>
                      <span className="text-body-md font-semibold text-on-surface">
                        {ex.sets} × {ex.reps ? `${ex.reps}` : `${ex.duration_seconds || 30}s`}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-surface-container border border-outline-variant/20">
                      <span className="text-[10px] uppercase text-on-surface-variant block">Rest</span>
                      <span className="text-body-md font-semibold text-primary">{ex.rest_seconds ?? 60}s</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-surface-container border border-outline-variant/20">
                      <span className="text-[10px] uppercase text-on-surface-variant block">Focus</span>
                      <span className="text-body-md font-semibold text-tertiary capitalize">{ex.category}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function SummaryCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-container border border-outline-variant/20 p-3">
      <p className="text-label-sm text-on-surface-variant uppercase">{label}</p>
      <p className="text-title-md text-on-surface mt-0.5">{value}</p>
    </div>
  )
}
