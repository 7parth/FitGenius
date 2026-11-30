import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

const MUSCLE_CHIPS = [
  { id: '', label: 'All muscles' },
  { id: 'chest', label: 'Chest' },
  { id: 'lats', label: 'Back' },
  { id: 'quadriceps', label: 'Quadriceps' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'core', label: 'Core' },
]

const EQUIPMENT_CHIPS = [
  { id: '', label: 'All equipment' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'barbell', label: 'Barbell' },
  { id: 'cables', label: 'Cables' },
  { id: 'pull_up_bar', label: 'Pull-up bar' },
  { id: 'yoga_mat', label: 'Yoga mat' },
]

type Exercise = {
  id: string
  name: string
  description?: string | null
  category: string
  difficulty: string
  primary_muscles: string[]
  secondary_muscles: string[]
  equipment_required: string[]
  instructions: string[]
  tips: string[]
  default_sets: number
  default_reps?: number | null
  default_duration_seconds?: number | null
  rest_seconds: number
  supports_pose_analysis: boolean
}

export default function ExercisesPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [muscleGroup, setMuscleGroup] = useState('')
  const [equipment, setEquipment] = useState('')
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['exercises', muscleGroup, equipment, search],
    queryFn: () => api.get('/exercises', {
      params: {
        page: 1,
        page_size: 100,
        primary_muscle: muscleGroup || undefined,
        equipment: equipment || undefined,
        search: search || undefined,
      },
    }).then(response => response.data),
  })

  const exercises: Exercise[] = data?.items ?? []
  const activeExercise = exercises.find(exercise => exercise.id === selectedExerciseId) ?? exercises[0]

  return (
    <main className="flex flex-col gap-6 pb-16 text-on-surface">
      <header className="flex flex-col justify-between gap-4 pt-2 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Exercise library</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Find your next movement</h1>
          <p className="mt-2 max-w-3xl text-sm text-on-surface-variant">
            Browse the exercise catalog, review instructions and equipment, and open live form tracking for supported movements.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/workout/recommend')}
          className="self-start rounded-xl bg-primary-container px-4 py-2.5 font-semibold text-on-primary-container lg:self-auto"
        >
          Open workout planner
        </button>
      </header>

      <section aria-label="Exercise catalog summary" className="grid gap-3 sm:grid-cols-3">
        <Summary label="Catalog results" value={isLoading ? '…' : String(data?.total ?? 0)} />
        <Summary label="Pose-tracking movements" value={String(exercises.filter(exercise => exercise.supports_pose_analysis).length)} />
        <Summary label="Current filters" value={[muscleGroup, equipment].filter(Boolean).length ? 'Active' : 'None'} />
      </section>

      <section className="space-y-4 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-5 shadow-lg">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            aria-label="Search exercises"
            placeholder="Search exercises by name…"
            className="min-w-0 flex-1 rounded-xl border border-outline-variant/40 bg-surface-container px-4 py-2.5 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-1 focus:ring-primary-container"
          />
          <button
            type="button"
            onClick={() => { setMuscleGroup(''); setEquipment(''); setSearch('') }}
            disabled={!muscleGroup && !equipment && !search}
            className="rounded-xl border border-outline-variant/30 bg-surface-container px-4 py-2.5 text-sm text-on-surface-variant disabled:opacity-40"
          >
            Reset filters
          </button>
        </div>

        <FilterGroup label="Primary muscle">
          {MUSCLE_CHIPS.map(chip => (
            <FilterChip key={chip.id || 'all-muscles'} selected={muscleGroup === chip.id} onClick={() => setMuscleGroup(chip.id)}>
              {chip.label}
            </FilterChip>
          ))}
        </FilterGroup>
        <FilterGroup label="Required equipment">
          {EQUIPMENT_CHIPS.map(chip => (
            <FilterChip key={chip.id || 'all-equipment'} selected={equipment === chip.id} onClick={() => setEquipment(chip.id)}>
              {chip.label}
            </FilterChip>
          ))}
        </FilterGroup>
      </section>

      {isLoading ? (
        <div role="status" className="flex justify-center rounded-2xl bg-surface-container-low p-12"><LoadingSpinner size="lg" /></div>
      ) : isError ? (
        <p role="alert" className="rounded-xl border border-error/30 bg-error-container/10 p-4 text-sm text-error">
          Could not load exercises: {getErrorMessage(error)}
        </p>
      ) : exercises.length === 0 ? (
        <p role="status" className="rounded-2xl bg-surface-container-low p-8 text-center text-sm text-on-surface-variant">
          No exercises match these filters. Try a different search or reset the filters.
        </p>
      ) : (
        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
          <div className="grid gap-3 sm:grid-cols-2" role="list" aria-label="Exercises">
            {exercises.map(exercise => (
              <article key={exercise.id} role="listitem" className={`rounded-2xl border bg-surface-container-low p-4 transition ${selectedExerciseId === exercise.id || (!selectedExerciseId && exercises[0]?.id === exercise.id) ? 'border-primary-container/60 shadow-[0_0_16px_rgba(0,240,255,0.12)]' : 'border-outline-variant/30'}`}>
                <button
                  type="button"
                  aria-pressed={activeExercise?.id === exercise.id}
                  onClick={() => setSelectedExerciseId(exercise.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-on-surface">{exercise.name}</h2>
                    <span className="shrink-0 rounded-full bg-surface-container-high px-2 py-1 text-[10px] capitalize text-on-surface-variant">{exercise.difficulty}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 min-h-10 text-xs text-on-surface-variant">
                    {exercise.description || `${exercise.category} exercise`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {exercise.primary_muscles.map(muscle => <span key={muscle} className="rounded bg-primary-container/10 px-2 py-1 text-[10px] capitalize text-primary">{muscle}</span>)}
                  </div>
                </button>
                <div className="mt-4 flex gap-2 border-t border-outline-variant/20 pt-3">
                  {exercise.supports_pose_analysis && (
                    <button type="button" onClick={() => navigate('/workout/pose')} className="rounded-lg bg-primary-container/15 px-3 py-2 text-xs font-semibold text-primary">
                      Analyze form
                    </button>
                  )}
                  <Link to={`/exercises/${exercise.id}`} className="rounded-lg bg-surface-container-high px-3 py-2 text-xs font-semibold text-on-surface-variant">
                    Exercise details
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {activeExercise && <ExerciseDetails exercise={activeExercise} />}
        </section>
      )}
    </main>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-4"><p className="text-xs uppercase tracking-wide text-on-surface-variant">{label}</p><p className="mt-1 text-2xl font-bold text-on-surface">{value}</p></div>
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex flex-col gap-2"><span className="text-xs font-semibold text-on-surface-variant">{label}</span><div className="flex flex-wrap gap-2">{children}</div></div>
}

function FilterChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${selected ? 'border-primary-container bg-primary-container text-on-primary-container' : 'border-outline-variant/30 bg-surface-container text-on-surface-variant hover:text-on-surface'}`}>{children}</button>
}

function ExerciseDetails({ exercise }: { exercise: Exercise }) {
  return (
    <aside className="space-y-5 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-5" aria-label="Selected exercise details">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Selected movement</p>
        <h2 className="mt-1 text-xl font-bold text-on-surface">{exercise.name}</h2>
        {exercise.description && <p className="mt-2 text-sm text-on-surface-variant">{exercise.description}</p>}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-xs text-on-surface-variant">Category</dt><dd className="mt-1 capitalize">{exercise.category}</dd></div>
        <div><dt className="text-xs text-on-surface-variant">Difficulty</dt><dd className="mt-1 capitalize">{exercise.difficulty}</dd></div>
        <div><dt className="text-xs text-on-surface-variant">Prescription</dt><dd className="mt-1">{exercise.default_sets} sets{exercise.default_reps ? ` × ${exercise.default_reps} reps` : ''}</dd></div>
        <div><dt className="text-xs text-on-surface-variant">Rest</dt><dd className="mt-1">{exercise.rest_seconds}s</dd></div>
      </dl>
      <div>
        <h3 className="text-sm font-semibold">Equipment</h3>
        <p className="mt-1 text-sm text-on-surface-variant">{exercise.equipment_required.length ? exercise.equipment_required.join(', ') : 'No equipment required'}</p>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Instructions</h3>
        {exercise.instructions.length ? <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-on-surface-variant">{exercise.instructions.map((instruction, index) => <li key={`${index}-${instruction}`}>{instruction}</li>)}</ol> : <p className="mt-1 text-sm text-on-surface-variant">Instructions are not available for this movement yet.</p>}
      </div>
      {exercise.tips.length > 0 && <div><h3 className="text-sm font-semibold">Form tips</h3><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-on-surface-variant">{exercise.tips.map((tip, index) => <li key={`${index}-${tip}`}>{tip}</li>)}</ul></div>}
      {exercise.supports_pose_analysis && <p className="rounded-lg bg-secondary-container/15 px-3 py-2 text-xs text-secondary">Live pose analysis is supported for this exercise.</p>}
    </aside>
  )
}
