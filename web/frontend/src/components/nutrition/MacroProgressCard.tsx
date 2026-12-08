import { PieChart } from 'lucide-react'

interface MacroProgressCardProps {
  proteinG: number
  carbsG: number
  fatG: number
  targetProteinG: number
  targetCarbsG: number
  targetFatG: number
}

export function MacroProgressCard({
  proteinG,
  carbsG,
  fatG,
  targetProteinG,
  targetCarbsG,
  targetFatG,
}: MacroProgressCardProps) {
  const rings = [
    {
      label: 'Protein',
      consumed: Math.round(proteinG),
      target: Math.max(1, targetProteinG),
      stroke: '#5AB2F6',
    },
    {
      label: 'Carbs',
      consumed: Math.round(carbsG),
      target: Math.max(1, targetCarbsG),
      stroke: '#E9A23B',
    },
    {
      label: 'Fats',
      consumed: Math.round(fatG),
      target: Math.max(1, targetFatG),
      stroke: '#34D399',
    },
  ]

  const radius = 34
  const circumference = 2 * Math.PI * radius

  return (
    <article
      aria-label="Macro Progress"
      className="glass-card rounded-[24px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-white/[0.08]"
    >
      <div className="flex items-center gap-2.5">
        <span className="w-8 h-8 rounded-xl bg-[#93D5FF]/15 text-[#93D5FF] flex items-center justify-center">
          <PieChart className="w-4 h-4" aria-hidden="true" />
        </span>
        <h2 className="font-display text-base md:text-lg font-semibold text-white">
          Macro Progress
        </h2>
      </div>

      <div className="grid grid-cols-3 gap-3 items-center pt-1">
        {rings.map((ring) => {
          const pct = Math.min(100, Math.round((ring.consumed / ring.target) * 100))
          const offset = circumference * (1 - pct / 100)

          return (
            <div key={ring.label} className="flex flex-col items-center text-center gap-2.5">
              <div className="relative w-[84px] h-[84px] flex items-center justify-center">
                <svg
                  viewBox="0 0 84 84"
                  className="w-full h-full -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="42"
                    cy="42"
                    r={radius}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r={radius}
                    fill="none"
                    stroke={ring.stroke}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute font-display text-base font-bold text-white tabular-nums">
                  {pct}%
                </span>
              </div>

              <div>
                <p className="text-sm font-medium text-white">{ring.label}</p>
                <p className="text-xs text-[#9CA3AF] tabular-nums mt-0.5">
                  {ring.consumed} / {ring.target} g
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </article>
  )
}
