import { ArrowRight, Target } from 'lucide-react'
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
      className="rounded-[24px] p-5 md:p-6 relative overflow-hidden flex flex-col justify-between min-h-[192px] bg-gradient-to-br from-[#CBE9FF] via-[#A9DCFE] to-[#87C9F6] text-[#111622] shadow-[0_14px_34px_rgba(147,213,255,0.16)]"
    >
      {/* Subtle tonal Spartan / athletic shield emblem watermark */}
      <svg
        viewBox="0 0 180 180"
        aria-hidden="true"
        className="pointer-events-none absolute -right-3 bottom-0 w-40 h-40 text-[#1E3A5F] opacity-[0.14]"
        fill="currentColor"
      >
        <path d="M90 16C74 16 61 24 54 37L40 31C38 45 43 58 53 67C46 82 47 101 56 116L68 158C75 162 82 164 90 164C98 164 105 162 112 158L124 116C133 101 134 82 127 67C137 58 142 45 140 31L126 37C119 24 106 16 90 16ZM90 34C102 34 112 42 114 54H66C68 42 78 34 90 34ZM65 72H85V112L74 128L67 98C63 90 63 80 65 72ZM115 72C117 80 117 90 113 98L106 128L95 112V72H115Z" />
      </svg>

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-[#111622]/10 text-[#111622] flex items-center justify-center">
            <Target className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-base md:text-lg font-semibold text-[#111622]">
            Nutrition Goal
          </h2>
        </div>

        {prefLabel && (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-[#111622]/10 text-[#111622]">
            {prefLabel}
          </span>
        )}
      </div>

      <div className="relative z-10 my-2">
        <p className="font-display text-[28px] sm:text-[32px] font-bold tracking-tight text-[#111622] leading-tight">
          {goalTitle}
        </p>
        <p className="text-sm font-medium text-[#111622]/80 mt-1 tabular-nums">
          ~ {targetCalories.toLocaleString()} Cal/day
        </p>
      </div>

      <div className="relative z-10 flex items-center justify-end">
        <button
          type="button"
          onClick={onEditGoal}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#1E2B3B]/80 hover:bg-[#111622] text-white text-xs font-semibold px-4 py-2 transition-all shadow-sm"
        >
          <span>Edit Goal</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  )
}
