import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { EmptyState } from '@/components/ui/EmptyState'

import { Dumbbell } from 'lucide-react'

export default function ExerciseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: exercise, isLoading, isError } = useQuery({
    queryKey: ['exercise', id],
    queryFn: () => api.get(`/exercises/${id}`).then(r => r.data),
    enabled: !!id,
  })

  const { data: alternatives } = useQuery({
    queryKey: ['exercise-alternatives', id],
    queryFn: () => api.get(`/exercises/${id}/alternatives`).then(r => r.data),
    enabled: !!id,
  })

  if (isLoading) return <div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div>
  if (isError || !exercise) return (
    <div className="p-8">
      <EmptyState
        icon={Dumbbell}
        title="Movement not found"
        description="This movement may have been archived or removed from the neural atlas."
        action={<button onClick={() => navigate('/exercises')} className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold text-sm mt-4">Back to movement atlas</button>}
      />
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16 text-[#1C1B1B]">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-[#5E5F5C] hover:text-[#141413] transition-colors text-sm font-medium"
      >
        <span className="material-symbols-outlined text-base">arrow_back</span>
        <span>Back to Movement Atlas</span>
      </button>

      {/* Hero Header Card */}
      <div className="p-6 md:p-8 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-[4px] text-xs font-mono font-medium bg-[#E8F2EC] text-[#2D6A4F] border border-[#2D6A4F]/25 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                33-Keypoint Track Ready
              </span>
              <span className="px-2.5 py-0.5 rounded-[4px] text-xs font-mono bg-[#E3DACC] text-[#9E472A] border border-[#C7C7C0] uppercase">
                {exercise.category}
              </span>
              <span className="px-2.5 py-0.5 rounded-[4px] text-xs font-mono bg-[#FDF8F7] text-[#464742] border border-[#E8E6DC] uppercase">
                {exercise.difficulty}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] tracking-tight mt-1">
              {exercise.name}
            </h1>
            <p className="text-[#464742] text-sm leading-relaxed max-w-2xl">
              {exercise.description}
            </p>
          </div>

          <button
            onClick={() => navigate('/workout/pose')}
            className="shrink-0 px-5 py-3 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] font-medium text-sm transition-colors flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-lg text-[#D97757]">videocam</span>
            <span>Track Form Live (Pose AI)</span>
          </button>
        </div>

        {/* Quick specs grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-[#E8E6DC] font-mono text-center">
          <div className="p-3 rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC]">
            <span className="text-[10px] text-[#5E5F5C] uppercase block">Target Sets</span>
            <span className="text-lg font-semibold text-[#141413]">{exercise.default_sets ?? 4}</span>
          </div>
          <div className="p-3 rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC]">
            <span className="text-[10px] text-[#5E5F5C] uppercase block">Prescribed Reps</span>
            <span className="text-lg font-semibold text-[#9E472A]">{exercise.default_reps ?? (exercise.default_duration_seconds ? `${exercise.default_duration_seconds}s` : '8-10')}</span>
          </div>
          <div className="p-3 rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC]">
            <span className="text-[10px] text-[#5E5F5C] uppercase block">Intra-Set Rest</span>
            <span className="text-lg font-semibold text-[#2D6A4F]">{exercise.rest_seconds ?? 90}s</span>
          </div>
          <div className="p-3 rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC]">
            <span className="text-[10px] text-[#5E5F5C] uppercase block">Metabolic Burn</span>
            <span className="text-lg font-semibold text-[#1D3557]">{exercise.calories_per_minute ? `~${exercise.calories_per_minute} kcal/m` : '~8 kcal/m'}</span>
          </div>
        </div>
      </div>

      {/* Muscles Worked */}
      {(exercise.primary_muscles?.length > 0 || exercise.secondary_muscles?.length > 0) && (
        <div className="p-6 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#141413] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#9E472A] text-xl">accessibility_new</span>
            Electromyographic Recruitment Vectors
          </h2>
          <div className="space-y-4">
            {exercise.primary_muscles?.length > 0 && (
              <div>
                <p className="text-xs font-mono text-[#9E472A] uppercase tracking-wider mb-2 font-medium">Primary Agonist Drivers</p>
                <div className="flex flex-wrap gap-2">
                  {exercise.primary_muscles.map((m: string) => (
                    <span key={m} className="px-3 py-1 rounded-[4px] font-mono text-xs font-medium bg-[#E3DACC] text-[#141413] border border-[#C7C7C0]">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {exercise.secondary_muscles?.length > 0 && (
              <div>
                <p className="text-xs font-mono text-[#5E5F5C] uppercase tracking-wider mb-2">Secondary Stabilizers</p>
                <div className="flex flex-wrap gap-2">
                  {exercise.secondary_muscles.map((m: string) => (
                    <span key={m} className="px-3 py-1 rounded-[4px] font-mono text-xs bg-[#FDF8F7] text-[#464742] border border-[#E8E6DC]">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Instructions / Execution Guide */}
      {exercise.instructions?.length > 0 && (
        <div className="p-6 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#141413] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#2D6A4F] text-xl">fact_check</span>
            Kinetic Execution Steps
          </h2>
          <ol className="space-y-3">
            {exercise.instructions.map((step: string, i: number) => (
              <li key={i} className="flex gap-3 text-sm text-[#464742] leading-relaxed p-3 rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC]">
                <span className="w-6 h-6 rounded-[4px] bg-[#141413] text-[#FAF9F5] font-mono font-medium text-xs flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Alternatives */}
      {alternatives?.length > 0 && (
        <div className="p-6 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#141413]">Biomechanical Alternatives</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {alternatives.map((alt: any) => (
              <button
                key={alt.id}
                onClick={() => navigate(`/exercises/${alt.id}`)}
                className="p-3.5 rounded-[4px] bg-[#FDF8F7] hover:bg-[#E3DACC] border border-[#E8E6DC] text-left transition-colors group flex items-center justify-between"
              >
                <div>
                  <h4 className="text-sm font-semibold text-[#141413] group-hover:text-[#9E472A] transition-colors">{alt.name}</h4>
                  <span className="text-xs text-[#5E5F5C] uppercase font-mono">{alt.category}</span>
                </div>
                <span className="material-symbols-outlined text-[#5E5F5C] group-hover:text-[#141413] transition-transform group-hover:translate-x-1">
                  chevron_right
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
