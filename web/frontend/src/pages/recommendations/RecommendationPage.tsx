import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronDown, Clock3, Dumbbell, Play, RefreshCw, SlidersHorizontal, Video } from 'lucide-react'
import coachArt from '@/assets/coach/hero.jpg'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'
import type { UserProfile } from '@/types'

type TrainingGoal = 'weight_loss' | 'muscle_gain' | 'endurance' | 'flexibility' | 'general'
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
  { value: 'general', label: 'General Fitness', fit: 'Balanced' },
]

const EQUIPMENT_OPTIONS = [
  { id: 'barbell', label: 'Barbell' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'cable_machine', label: 'Cable machine' },
  { id: 'pull_up_bar', label: 'Pull-up bar' },
  { id: 'resistance_bands', label: 'Resistance bands' },
  { id: 'bench', label: 'Bench' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'yoga_mat', label: 'Yoga mat' },
  { id: 'plyo_box', label: 'Plyo box' },
  { id: 'jump_rope', label: 'Jump rope' },
  { id: 'bodyweight', label: 'Bodyweight' },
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
  const [equipment, setEquipment] = useState<string[]>(['barbell', 'dumbbells', 'cable_machine', 'bodyweight'])
  const [preferencesInitialized, setPreferencesInitialized] = useState(false)
  const preferencesTouched = useRef(false)
  const [selectedMuscles, setSelectedMuscles] = useState<string[]>([
    'chest',
    'shoulders',
    'triceps',
    'core',
  ])
  const [poseOnlyFilter, setPoseOnlyFilter] = useState(false)
  const [feedbackGiven, setFeedbackGiven] = useState<'liked' | 'disliked' | null>(null)

  const profileQuery = useQuery({
    queryKey: ['my-profile'],
    queryFn: () => api.get<UserProfile>('/profile/me').then((r) => r.data),
    staleTime: 60_000,
  })

  useEffect(() => {
    if (preferencesInitialized || (!profileQuery.isSuccess && !profileQuery.isError)) return

    const profile = profileQuery.data
    if (profile && !preferencesTouched.current) {
      if (GOALS.some((item) => item.value === profile.primary_goal)) {
        setGoal(profile.primary_goal as TrainingGoal)
      }
      if (['beginner', 'intermediate', 'advanced'].includes(profile.fitness_level)) {
        setFitnessLevel(profile.fitness_level as FitnessLevel)
      }
      if (Number.isFinite(profile.preferred_duration_minutes)) {
        setDuration(Math.max(10, Math.min(180, profile.preferred_duration_minutes)))
      }
      const normalizedEquipment = (profile.available_equipment ?? []).map((item) =>
        item === 'cables' ? 'cable_machine' : item,
      )
      setEquipment([...new Set([...normalizedEquipment, 'bodyweight'])])
    }
    setPreferencesInitialized(true)
  }, [preferencesInitialized, profileQuery.data, profileQuery.isError, profileQuery.isSuccess])

  const availableEquipment = equipment

  const { data: recommendation, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['recommendation', goal, duration, fitnessLevel, availableEquipment, selectedMuscles],
    enabled: preferencesInitialized,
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
  const toggleEquipment = (key: string, checked: boolean) => {
    preferencesTouched.current = true
    setEquipment((previous) =>
      checked ? [...new Set([...previous, key])] : previous.filter((item) => item !== key),
    )
  }

  const planIsLoading = !preferencesInitialized || isLoading || profileQuery.isLoading
  const goalLabel = GOALS.find(item => item.value === goal)?.label
  const stage = STAGES.find(item => item.key === recommendation?.stage)?.label
  const adjustments = recommendation?.payload?.adjustments
  const panel = 'rounded-2xl border border-white/[0.08] bg-[#181d27]'
  const action = 'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#a9dcff] hover:bg-white/[0.06] disabled:opacity-50'

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-6">
      <header className="relative isolate overflow-hidden rounded-2xl border border-sky-200/10 bg-[#101924] px-5 py-7 sm:px-8 sm:py-9">
        <img src={coachArt} alt="" className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-[42%] object-cover object-left opacity-40 [mask-image:linear-gradient(to_right,transparent,black_38%)]" />
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Your Workout Plan</h1>
        <p className="mt-2 capitalize text-slate-300">{goalLabel} · {fitnessLevel}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" disabled={startMutation.isPending || isFetching || !exercises.length}
            onClick={() => startMutation.mutate()} className="inline-flex items-center gap-2 rounded-xl bg-sky-300 px-5 py-2.5 font-semibold text-slate-950 hover:bg-sky-200 disabled:opacity-50">
            <Play size={16} />{startMutation.isPending ? 'Starting…' : 'Start Workout'}
          </button>
          <span className="inline-flex items-center gap-2 text-sm text-slate-200"><Clock3 size={16} />{recommendation?.payload?.estimated_duration_minutes ?? duration} min</span>
          <span className="inline-flex items-center gap-2 text-sm text-slate-200"><Dumbbell size={16} />{planIsLoading ? 'Loading exercises…' : `${exercises.length} exercises`}</span>
        </div>
      </header>

      <details className={`group ${panel}`}>
        <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 sm:px-6">
          <SlidersHorizontal size={18} className="text-sky-300" />
          <span className="font-semibold">Workout preferences</span>
          <span className="ml-auto hidden text-sm text-slate-400 sm:inline">{selectedMuscles.length} muscle groups · {availableEquipment.length} equipment options</span>
          <ChevronDown size={17} className="ml-auto transition-transform group-open:rotate-180 sm:ml-0" />
        </summary>
        <div className="grid gap-6 border-t border-white/[0.07] p-5 sm:grid-cols-2 sm:p-6">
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
                  aria-pressed={goal === g.value}
                  onClick={() => {
                    preferencesTouched.current = true
                    setGoal(g.value)
                  }}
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
                onChange={(e) => {
                  preferencesTouched.current = true
                  setFitnessLevel(e.target.value as FitnessLevel)
                }}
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
                min={10}
                max={180}
                step={5}
                value={duration}
                onChange={(e) => {
                  preferencesTouched.current = true
                  setDuration(Number(e.target.value))
                }}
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
              {[...EQUIPMENT_OPTIONS, ...equipment
                .filter((item) => !EQUIPMENT_OPTIONS.some((option) => option.id === item))
                .map((id) => ({ id, label: id.replace(/_/g, ' ') }))].map((eq) => (
                <label
                  key={eq.id}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/25 text-body-sm text-on-surface cursor-pointer hover:border-primary/40"
                >
                  <input
                    type="checkbox"
                    checked={equipment.includes(eq.id)}
                    disabled={eq.id === 'bodyweight'}
                    onChange={(e) => toggleEquipment(eq.id, e.target.checked)}
                    className="accent-primary rounded"
                  />
                  <span>{eq.label}</span>
                </label>
              ))}
            </div>
          </div>


        </div>
      </details>

      <section className={panel} aria-labelledby="exercise-lineup">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <h2 id="exercise-lineup" className="text-lg font-semibold">Exercise lineup</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" className="accent-sky-300" checked={poseOnlyFilter} onChange={e => setPoseOnlyFilter(e.target.checked)} />
              Pose-supported only
            </label>
            <button className={action} disabled={isFetching} onClick={() => void refetch()}><RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />{isFetching ? 'Generating…' : 'Regenerate Plan'}</button>
          </div>
        </header>
          {planIsLoading ? (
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

            <ol className="divide-y divide-white/[0.06] px-5 sm:px-6">
              {exercises.map((ex, idx) => (
                <li key={ex.exercise_id || idx} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                  <span className="font-mono text-xs text-sky-300" aria-hidden="true">{String(idx + 1).padStart(2, '0')}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-slate-100">{ex.name}</h3>
                    <p className="mt-1 text-xs capitalize text-slate-400">{ex.category} · {ex.difficulty}</p>
                  </div>
                  {ex.supports_pose_analysis && <Link className={action} to="/workout/pose"><Video size={15} />Pose</Link>}
                  <div className="w-full pl-8 text-sm tabular-nums text-slate-200 sm:w-32 sm:pl-0 sm:text-right">
                    {ex.sets} × {ex.reps != null ? `${ex.reps} reps` : `${ex.duration_seconds ?? 30}s`}
                    <span className="ml-3 text-xs text-slate-400 sm:ml-0 sm:mt-1 sm:block">{ex.rest_seconds ?? 60}s rest</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        <footer className="border-t border-white/[0.07] px-4 py-2"><Link className={action} to="/exercises"><BookOpen size={15} />Browse All Exercises</Link></footer>
      </section>
      {recommendation && <details className={`group ${panel}`}>
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-medium sm:px-6">
          Plan insights &amp; feedback <ChevronDown size={17} className="transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-4 border-t border-white/[0.07] px-5 py-5 sm:px-6">
          {recommendation.payload?.rationale && <p className="text-sm leading-relaxed text-slate-300">{recommendation.payload.rationale}</p>}
          <p className="text-xs text-slate-400">{[
            stage,
            adjustments?.fatigue_level && `Recovery: ${adjustments.fatigue_level}`,
            adjustments?.intensity_modifier != null && `Intensity: ${Math.round(adjustments.intensity_modifier * 100)}%`,
            recommendation.confidence_score != null && `Confidence: ${Math.round(recommendation.confidence_score * 100)}%`,
          ].filter(Boolean).join(' · ')}</p>
            {/* Feedback Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-body-sm text-on-surface-variant">
                How does this plan feel?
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

        </div>
      </details>}
    </div>
  )
}
