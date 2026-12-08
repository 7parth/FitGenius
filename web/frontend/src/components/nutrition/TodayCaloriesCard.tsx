import { useState } from 'react'
import { Flame, Info } from 'lucide-react'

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
      className="glass-card rounded-[24px] p-5 md:p-6 relative overflow-hidden flex flex-col justify-between min-h-[192px] border border-white/[0.08]"
    >
      {/* Subtle atmospheric mountain silhouette on the right */}
      <svg
        viewBox="0 0 260 150"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 h-full w-3/4 opacity-80"
      >
        <defs>
          <linearGradient id="cal-peak-far" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(147, 213, 255, 0.16)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </linearGradient>
          <linearGradient id="cal-peak-near" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="rgba(195, 229, 255, 0.28)" />
            <stop offset="55%" stopColor="rgba(110, 178, 230, 0.10)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </linearGradient>
        </defs>
        <path
          d="M 55 150 L 148 34 L 222 108 L 260 72 L 260 150 Z"
          fill="url(#cal-peak-far)"
        />
        <path
          d="M 108 150 L 188 18 L 238 82 L 260 58 L 260 150 Z"
          fill="url(#cal-peak-near)"
        />
        <path
          d="M 188 18 L 164 56 L 182 48 L 195 62 L 210 46 Z"
          fill="rgba(225, 243, 255, 0.24)"
        />
      </svg>

      {/* Ambient left glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -left-10 w-36 h-36 rounded-full bg-[#93D5FF]/[0.06] blur-2xl"
      />

      {/* Card Content */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#FBBF24]/15 text-[#FBBF24] flex items-center justify-center">
            <Flame className="w-4 h-4 fill-[#FBBF24]" aria-hidden="true" />
          </span>
          <h2 className="font-display text-base md:text-lg font-semibold text-white">
            Today&apos;s Calories
          </h2>
        </div>

        <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[#93D5FF] tabular-nums">
          {rawPct}%
        </span>
      </div>

      <div className="relative z-10 my-3">
        <p className="font-display text-[34px] sm:text-[38px] leading-none font-bold tracking-tight text-white tabular-nums">
          {Math.round(consumedCalories).toLocaleString()}
          <span className="text-base sm:text-lg font-medium text-[#9CA3AF] ml-1.5">
            / {safeTarget.toLocaleString()} Cal
          </span>
        </p>

        <div className="mt-3.5 h-2.5 w-full rounded-full bg-white/[0.09] overflow-hidden p-[1px]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isOver
                ? 'bg-gradient-to-r from-[#FBBF24] to-[#F87171]'
                : 'bg-gradient-to-r from-[#5AB2F6] to-[#93D5FF]'
            }`}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm text-[#D1D5DB] tabular-nums">
          <span>
            <strong className="font-semibold text-white">
              {Math.abs(Math.round(diff)).toLocaleString()} Cal
            </strong>{' '}
            {isOver ? 'over goal' : 'remaining'}
          </span>
          <button
            type="button"
            aria-label="Calorie breakdown info"
            aria-expanded={showInfo}
            onClick={() => setShowInfo((prev) => !prev)}
            className="text-[#9CA3AF] hover:text-[#93D5FF] transition-colors p-0.5 rounded-full"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {showInfo && (
        <div
          role="region"
          aria-label="Daily calorie breakdown"
          className="relative z-10 mt-2 rounded-xl bg-[#0D111A]/90 border border-white/[0.1] px-3 py-2 text-[11px] text-[#9CA3AF] flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            {mealCount} {mealCount === 1 ? 'meal' : 'meals'} logged today
          </span>
          <span className="tabular-nums text-[#E5E7EB]">
            P {Math.round(proteinG * 4)} · C {Math.round(carbsG * 4)} · F {Math.round(fatG * 9)} kcal
          </span>
        </div>
      )}
    </article>
  )
}
