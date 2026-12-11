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
    <main className="flex flex-col gap-6 pb-16 text-[#171717]">
      <header className="flex flex-col justify-between gap-4 border-b border-[#DED9D0] pb-4 pt-2 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-[#BE603D]">Exercise library</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#171717]">Find your next movement</h1>
          <p className="mt-2 max-w-3xl text-sm text-[#68645F]">
            Browse the exercise catalog, review instructions and equipment, and open live form tracking for supported movements.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/workout/recommend')}
          className="self-start rounded-[2px] bg-[#191919] px-4 py-2.5 text-sm font-medium text-[#F8F6F0] hover:bg-[#D97850] lg:self-auto transition-colors"
        >
          Open workout planner
        </button>
      </header>

      <section aria-label="Exercise catalog summary" className="grid gap-3 sm:grid-cols-3">
        <Summary label="Catalog results" value={isLoading ? '…' : String(data?.total ?? 0)} />
        <Summary label="Pose-tracking movements" value={String(exercises.filter(exercise => exercise.supports_pose_analysis).length)} />
        <Summary label="Current filters" value={[muscleGroup, equipment].filter(Boolean).length ? 'Active' : 'None'} />
      </section>

      <section className="space-y-4 rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            aria-label="Search exercises"
            placeholder="Search exercises by name…"
            className="min-w-0 flex-1 rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0] px-4 py-2.5 text-sm text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => { setMuscleGroup(''); setEquipment(''); setSearch('') }}
            disabled={!muscleGroup && !equipment && !search}
            className="rounded-[2px] border border-[#DED9D0] bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#171717] hover:bg-[#EBE6DC] disabled:opacity-40 transition-colors"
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
        <div role="status" className="flex justify-center rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-12"><LoadingSpinner size="lg" /></div>
      ) : isError ? (
        <p role="alert" className="rounded-[4px] border border-[#A63A32]/30 bg-[#F6E2DF] p-4 text-sm text-[#7A231D]">
          Could not load exercises: {getErrorMessage(error)}
        </p>
      ) : exercises.length === 0 ? (
        <p role="status" className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-8 text-center text-sm text-[#68645F]">
          No exercises match these filters. Try a different search or reset the filters.
        </p>
      ) : (
        <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
          <div className="grid gap-3 sm:grid-cols-2" role="list" aria-label="Exercises">
            {exercises.map(exercise => (
              <article key={exercise.id} role="listitem" className={`rounded-[6px] border p-4 transition ${selectedExerciseId === exercise.id || (!selectedExerciseId && exercises[0]?.id === exercise.id) ? 'border-[#D97850] bg-[#F8F6F0]' : 'border-[#DED9D0] bg-[#F1EEE6]'}`}>
                <button
                  type="button"
                  aria-pressed={activeExercise?.id === exercise.id}
                  onClick={() => setSelectedExerciseId(exercise.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-[#171717]">{exercise.name}</h2>
                    <span className="shrink-0 rounded-[4px] bg-[#EBE6DC] px-2 py-1 font-mono text-[10px] capitalize text-[#68645F]">{exercise.difficulty}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 min-h-10 text-xs text-[#68645F]">
                    {exercise.description || `${exercise.category} exercise`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {exercise.primary_muscles.map(muscle => <span key={muscle} className="rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-2 py-0.5 font-mono text-[10px] capitalize text-[#BE603D]">{muscle}</span>)}
                  </div>
                </button>
                <div className="mt-4 flex gap-2 border-t border-[#DED9D0] pt-3">
                  {exercise.supports_pose_analysis && (
                    <button type="button" onClick={() => navigate('/workout/pose')} className="rounded-[2px] bg-[#191919] hover:bg-[#D97850] px-3 py-2 text-xs font-medium text-[#F8F6F0] transition-colors">
                      Analyze form
                    </button>
                  )}
                  <Link to={`/exercises/${exercise.id}`} className="rounded-[2px] border border-[#DED9D0] bg-[#F8F6F0] hover:bg-[#EBE6DC] px-3 py-2 text-xs font-medium text-[#171717] transition-colors">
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
  return <div className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-4"><p className="font-mono text-xs uppercase tracking-wide text-[#68645F]">{label}</p><p className="mt-1 font-display text-2xl font-semibold text-[#171717]">{value}</p></div>
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex flex-col gap-2"><span className="font-mono text-xs font-medium uppercase tracking-wider text-[#68645F]">{label}</span><div className="flex flex-wrap gap-2">{children}</div></div>
}

function FilterChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={`rounded-[4px] border px-3 py-1.5 text-xs font-medium transition ${selected ? 'border-[#191919] bg-[#191919] text-[#F8F6F0]' : 'border-[#DED9D0] bg-[#F8F6F0] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC]'}`}>{children}</button>
}

function ExerciseDetails({ exercise }: { exercise: Exercise }) {
  return (
    <aside className="space-y-5 rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5" aria-label="Selected exercise details">
      <div>
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-[#BE603D]">Selected movement</p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#171717]">{exercise.name}</h2>
        {exercise.description && <p className="mt-2 text-sm text-[#68645F]">{exercise.description}</p>}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="font-mono text-xs text-[#68645F]">Category</dt><dd className="mt-1 capitalize font-medium text-[#171717]">{exercise.category}</dd></div>
        <div><dt className="font-mono text-xs text-[#68645F]">Difficulty</dt><dd className="mt-1 capitalize font-medium text-[#171717]">{exercise.difficulty}</dd></div>
        <div><dt className="font-mono text-xs text-[#68645F]">Prescription</dt><dd className="mt-1 font-mono font-medium text-[#171717]">{exercise.default_sets} sets{exercise.default_reps ? ` × ${exercise.default_reps} reps` : ''}</dd></div>
        <div><dt className="font-mono text-xs text-[#68645F]">Rest</dt><dd className="mt-1 font-mono font-medium text-[#171717]">{exercise.rest_seconds}s</dd></div>
      </dl>
      <div>
        <h3 className="text-sm font-semibold text-[#171717]">Equipment</h3>
        <p className="mt-1 text-sm text-[#68645F]">{exercise.equipment_required.length ? exercise.equipment_required.join(', ') : 'No equipment required'}</p>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[#171717]">Instructions</h3>
        {exercise.instructions.length ? <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-[#68645F]">{exercise.instructions.map((instruction, index) => <li key={`${index}-${instruction}`}>{instruction}</li>)}</ol> : <p className="mt-1 text-sm text-[#68645F]">Instructions are not available for this movement yet.</p>}
      </div>
      {exercise.tips.length > 0 && <div><h3 className="text-sm font-semibold text-[#171717]">Form tips</h3><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[#68645F]">{exercise.tips.map((tip, index) => <li key={`${index}-${tip}`}>{tip}</li>)}</ul></div>}
      {exercise.supports_pose_analysis && <p className="rounded-[4px] border border-[#2F5D4A]/25 bg-[#E7EFEA] px-3 py-2 text-xs font-medium text-[#2F5D4A]">Live pose analysis is supported for this exercise.</p>}
    </aside>
  )
}
