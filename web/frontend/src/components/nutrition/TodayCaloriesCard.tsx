import { useState } from 'react'
import { Flame, Info } from 'lucide-react'
import TopographyPattern from '@/components/brand/TopographyPattern'

interface TodayCaloriesCardProps {
  consumedCalories: number
  targetCalories: number
  proteinG: number
  carbsG: number
  fatG: number
  mealCount: number
}

export function TodayCaloriesCard({
  consumedCalories,
  targetCalories,
  proteinG,
  carbsG,
  fatG,
  mealCount,
}: TodayCaloriesCardProps) {
  const [showInfo, setShowInfo] = useState(false)

  const safeTarget = Math.max(1, targetCalories)
  const rawPct = Math.round((consumedCalories / safeTarget) * 100)
  const clampedPct = Math.min(100, Math.max(0, rawPct))
  const diff = safeTarget - consumedCalories
  const isOver = diff < 0

  return (
    <article
      aria-label="Today's Calories"
      className="bg-[#F1EEE6] rounded-[6px] p-5 md:p-6 relative overflow-hidden flex flex-col justify-between min-h-[192px] border border-[#DED9D0]"
    >
      <TopographyPattern tone="copper" opacity={0.07} />

      {/* Card Content */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-[4px] bg-[#EBE6DC] border border-[#DED9D0] text-[#BE603D] flex items-center justify-center">
            <Flame className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl font-semibold text-[#171717]">
            Today&apos;s Calories
          </h2>
        </div>

        <span className="font-mono text-[11px] font-medium uppercase tracking-wider px-2.5 py-0.5 rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] text-[#BE603D] tabular-nums">
          {rawPct}%
        </span>
      </div>

      <div className="relative z-10 my-3">
        <p className="font-display text-[34px] sm:text-[38px] leading-none font-semibold tracking-tight text-[#171717] tabular-nums">
          {Math.round(consumedCalories).toLocaleString()}
          <span className="font-sans text-base sm:text-lg font-normal text-[#68645F] ml-1.5">
            / {safeTarget.toLocaleString()} Cal
          </span>
        </p>

        <div className="mt-3.5 h-2.5 w-full rounded-[2px] bg-[#DED9D0] overflow-hidden">
          <div
            className={`h-full rounded-[2px] transition-all duration-500 ${
              isOver ? 'bg-[#A63A32]' : 'bg-[#D97850]'
            }`}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm text-[#68645F] tabular-nums">
          <span>
            <strong className="font-semibold text-[#171717]">
              {Math.abs(Math.round(diff)).toLocaleString()} Cal
            </strong>{' '}
            {isOver ? 'over goal' : 'remaining'}
          </span>
          <button
            type="button"
            aria-label="Calorie breakdown info"
            aria-expanded={showInfo}
            onClick={() => setShowInfo((prev) => !prev)}
            className="text-[#68645F] hover:text-[#BE603D] transition-colors p-0.5 rounded-[4px]"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {showInfo && (
        <div
          role="region"
          aria-label="Daily calorie breakdown"
          className="relative z-10 mt-2 rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-[11px] text-[#68645F] flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            {mealCount} {mealCount === 1 ? 'meal' : 'meals'} logged today
          </span>
          <span className="font-mono tabular-nums text-[#171717]">
            P {Math.round(proteinG * 4)} · C {Math.round(carbsG * 4)} · F {Math.round(fatG * 9)} kcal
          </span>
        </div>
      )}
    </article>
  )
}
