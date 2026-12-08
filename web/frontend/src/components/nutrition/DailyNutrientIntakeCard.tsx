import { BarChart2, Droplet, Minus, Plus } from 'lucide-react'

interface DailyNutrientIntakeCardProps {
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
  targetProteinG: number
  targetCarbsG: number
  targetFatG: number
  targetWaterMl: number
  waterBusy?: boolean
  onAdjustWater: (deltaMl: number) => void
}

export function DailyNutrientIntakeCard({
  proteinG,
  carbsG,
  fatG,
  waterMl,
  targetProteinG,
  targetCarbsG,
  targetFatG,
  targetWaterMl,
  waterBusy = false,
  onAdjustWater,
}: DailyNutrientIntakeCardProps) {
  const safeWaterTarget = Math.max(500, targetWaterMl)
  const macroBars = [
    {
      label: 'Protein',
      consumed: `${Math.round(proteinG)}`,
      target: `${targetProteinG} g`,
      pct: Math.min(100, Math.round((proteinG / Math.max(1, targetProteinG)) * 100)),
      gradient: 'from-[#5AB2F6] to-[#93D5FF]',
    },
    {
      label: 'Carbs',
      consumed: `${Math.round(carbsG)}`,
      target: `${targetCarbsG} g`,
      pct: Math.min(100, Math.round((carbsG / Math.max(1, targetCarbsG)) * 100)),
      gradient: 'from-[#D97706] to-[#FBBF24]',
    },
    {
      label: 'Fats',
      consumed: `${Math.round(fatG)}`,
      target: `${targetFatG} g`,
      pct: Math.min(100, Math.round((fatG / Math.max(1, targetFatG)) * 100)),
      gradient: 'from-[#10B981] to-[#4ADE80]',
    },
  ]

  const waterPct = Math.min(100, Math.round((waterMl / safeWaterTarget) * 100))

  return (
    <article
      aria-label="Daily Nutrient Intake"
      className="glass-card rounded-[24px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-white/[0.08]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-[#93D5FF]/15 text-[#93D5FF] flex items-center justify-center">
            <BarChart2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-base md:text-lg font-semibold text-white">
            Daily Nutrient Intake
          </h2>
        </div>
      </div>

      <div className="space-y-4">
        {macroBars.map((row) => (
          <div key={row.label} className="grid grid-cols-[68px_1fr_auto] items-center gap-3">
            <span className="text-sm text-[#D1D5DB]">{row.label}</span>
            <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${row.gradient} transition-all duration-500`}
                style={{ width: `${row.pct}%` }}
              />
            </div>
            <span className="text-xs sm:text-sm font-semibold text-white tabular-nums text-right min-w-[82px]">
              {row.consumed}{' '}
              <span className="text-[#9CA3AF] font-normal">/ {row.target}</span>
            </span>
          </div>
        ))}

        {/* Water Row with Interactive Controls */}
        <div className="space-y-2.5 pt-1 border-t border-white/[0.06]">
          <div className="grid grid-cols-[68px_1fr_auto] items-center gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-sm text-[#D1D5DB]">
              <Droplet className="w-3.5 h-3.5 text-[#38BDF8] fill-[#38BDF8]" aria-hidden="true" />
              Water
            </span>
            <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-500"
                style={{ width: `${waterPct}%` }}
              />
            </div>
            <span className="text-xs sm:text-sm font-semibold text-white tabular-nums text-right min-w-[82px]">
              {(waterMl / 1000).toFixed(1)}{' '}
              <span className="text-[#9CA3AF] font-normal">
                / {(safeWaterTarget / 1000).toFixed(1)} L
              </span>
            </span>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              aria-label="Subtract 250ml water"
              disabled={waterBusy || waterMl <= 0}
              onClick={() => onAdjustWater(-250)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-medium text-[#D1D5DB] disabled:opacity-40 transition-colors"
            >
              <Minus className="w-3 h-3" aria-hidden="true" />
              250ml
            </button>
            <button
              type="button"
              aria-label="Add 250ml water"
              disabled={waterBusy}
              onClick={() => onAdjustWater(250)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#93D5FF]/15 hover:bg-[#93D5FF]/25 border border-[#93D5FF]/25 text-[11px] font-semibold text-[#93D5FF] disabled:opacity-40 transition-colors"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              250ml
            </button>
            <button
              type="button"
              aria-label="Add 500ml water"
              disabled={waterBusy}
              onClick={() => onAdjustWater(500)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#93D5FF]/15 hover:bg-[#93D5FF]/25 border border-[#93D5FF]/25 text-[11px] font-semibold text-[#93D5FF] disabled:opacity-40 transition-colors"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              500ml
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
