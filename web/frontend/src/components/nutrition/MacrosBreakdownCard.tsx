interface MacrosBreakdownCardProps {
  proteinG: number
  carbsG: number
  fatG: number
  targetProteinG: number
  targetCarbsG: number
  targetFatG: number
}

export function MacrosBreakdownCard({
  proteinG,
  carbsG,
  fatG,
  targetProteinG,
  targetCarbsG,
  targetFatG,
}: MacrosBreakdownCardProps) {
  const safeTargetP = Math.max(1, targetProteinG)
  const safeTargetC = Math.max(1, targetCarbsG)
  const safeTargetF = Math.max(1, targetFatG)

  const totalConsumedG = Math.max(0, proteinG + carbsG + fatG)
  const totalTargetG = safeTargetP + safeTargetC + safeTargetF
  const overallGoalPct = Math.min(100, Math.round((totalConsumedG / totalTargetG) * 100))

  // Three proportional donut arcs spanning the filled overall percentage
  const radius = 42
  const circumference = 2 * Math.PI * radius
  const fillFraction = Math.min(1, totalConsumedG / totalTargetG)
  const activeLength = circumference * fillFraction

  const pShare = totalConsumedG > 0 ? proteinG / totalConsumedG : 0
  const cShare = totalConsumedG > 0 ? carbsG / totalConsumedG : 0
  const fShare = totalConsumedG > 0 ? fatG / totalConsumedG : 0

  const gap = totalConsumedG > 0 ? 3 : 0
  const pLen = Math.max(0, activeLength * pShare - (pShare > 0 ? gap : 0))
  const cLen = Math.max(0, activeLength * cShare - (cShare > 0 ? gap : 0))
  const fLen = Math.max(0, activeLength * fShare - (fShare > 0 ? gap : 0))

  const pOffset = 0
  const cOffset = -(activeLength * pShare)
  const fOffset = -(activeLength * (pShare + cShare))

  const rows = [
    {
      label: 'Protein',
      consumed: Math.round(proteinG),
      target: targetProteinG,
      dotColor: 'bg-[#1D3557]',
    },
    {
      label: 'Carbs',
      consumed: Math.round(carbsG),
      target: targetCarbsG,
      dotColor: 'bg-[#D97757]',
    },
    {
      label: 'Fats',
      consumed: Math.round(fatG),
      target: targetFatG,
      dotColor: 'bg-[#2D6A4F]',
    },
  ]

  return (
    <article
      aria-label="Macros Breakdown"
      className="bg-[#F0EEE6] rounded-[6px] p-5 md:p-6 flex flex-col justify-between min-h-[192px] border border-[#E8E6DC]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[#141413]">
          Macros Breakdown
        </h2>
      </div>

      <div className="flex items-center justify-between gap-4 sm:gap-6 mt-2">
        {/* Donut Gauge */}
        <div className="relative w-[112px] h-[112px] shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 110 110"
            className="w-full h-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="#E8E6DC"
              strokeWidth="12"
            />
            {pLen > 0 && (
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#1D3557"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${pLen} ${circumference}`}
                strokeDashoffset={pOffset}
              />
            )}
            {cLen > 0 && (
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#D97757"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${cLen} ${circumference}`}
                strokeDashoffset={cOffset}
              />
            )}
            {fLen > 0 && (
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#2D6A4F"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${fLen} ${circumference}`}
                strokeDashoffset={fOffset}
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-display text-xl font-semibold text-[#141413] leading-none tabular-nums">
              {overallGoalPct}%
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5F5C] mt-1">
              of goal
            </span>
          </div>
        </div>

        {/* Legend Rows */}
        <div className="flex-1 min-w-0 space-y-3">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${row.dotColor}`} />
                <span className="text-[#1C1B1B] font-medium truncate">{row.label}</span>
              </div>
              <p className="text-[#141413] font-mono font-medium tabular-nums whitespace-nowrap">
                {row.consumed}{' '}
                <span className="text-[#5E5F5C] font-normal">/ {row.target} g</span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </article>
  )
}
