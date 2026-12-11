import { ArrowRight, Target } from 'lucide-react'
import TopographyPattern from '@/components/brand/TopographyPattern'
import { formatGoalLabel } from './types'

interface NutritionGoalCardProps {
  goalType?: string | null
  targetCalories: number
  dietaryPreference?: string | null
  onEditGoal: () => void
}

export function NutritionGoalCard({
  goalType,
  targetCalories,
  dietaryPreference,
  onEditGoal,
}: NutritionGoalCardProps) {
  const goalTitle = formatGoalLabel(goalType)
  const prefLabel =
    dietaryPreference && dietaryPreference !== 'anything'
      ? dietaryPreference.replace(/_/g, ' ')
      : null

  return (
    <article
      aria-label="Nutrition Goal"
      className="rounded-[6px] p-5 md:p-6 relative overflow-hidden flex flex-col justify-between min-h-[192px] bg-[#191919] text-[#F8F6F0] border border-[#191919]"
    >
      <TopographyPattern tone="copper" opacity={0.14} />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-[4px] bg-[#F8F6F0]/10 text-[#D97850] flex items-center justify-center border border-[#F8F6F0]/10">
            <Target className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl font-semibold text-[#F8F6F0] tracking-tight">
            Nutrition Goal
          </h2>
        </div>

        {prefLabel && (
          <span className="px-2.5 py-0.5 rounded-[4px] font-mono text-[11px] uppercase tracking-wider capitalize bg-[#F8F6F0]/10 text-[#DED9D0] border border-[#F8F6F0]/15">
            {prefLabel}
          </span>
        )}
      </div>

      <div className="relative z-10 my-2">
        <p className="font-display text-[30px] sm:text-[34px] font-semibold tracking-tight text-[#F8F6F0] leading-tight">
          {goalTitle}
        </p>
        <p className="font-mono text-sm text-[#DED9D0] mt-1 tabular-nums">
          ~ {targetCalories.toLocaleString()} Cal/day
        </p>
      </div>

      <div className="relative z-10 flex items-center justify-end">
        <button
          type="button"
          onClick={onEditGoal}
          className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#D97850] hover:bg-[#BE603D] text-[#F8F6F0] text-xs font-medium px-4 py-2 transition-colors"
        >
          <span>Edit Goal</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  )
}
