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
      fillColor: 'bg-[#1D3557]',
    },
    {
      label: 'Carbs',
      consumed: `${Math.round(carbsG)}`,
      target: `${targetCarbsG} g`,
      pct: Math.min(100, Math.round((carbsG / Math.max(1, targetCarbsG)) * 100)),
      fillColor: 'bg-[#D97757]',
    },
    {
      label: 'Fats',
      consumed: `${Math.round(fatG)}`,
      target: `${targetFatG} g`,
      pct: Math.min(100, Math.round((fatG / Math.max(1, targetFatG)) * 100)),
      fillColor: 'bg-[#2D6A4F]',
    },
  ]

  const waterPct = Math.min(100, Math.round((waterMl / safeWaterTarget) * 100))

  return (
    <article
      aria-label="Daily Nutrient Intake"
      className="bg-[#F0EEE6] rounded-[6px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-[#E8E6DC]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[4px] bg-[#E3DACC] text-[#141413] flex items-center justify-center">
            <BarChart2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Daily Nutrient Intake
          </h2>
        </div>
      </div>

      <div className="space-y-4">
        {macroBars.map((row) => (
          <div key={row.label} className="grid grid-cols-[68px_1fr_auto] items-center gap-3">
            <span className="text-sm font-medium text-[#464742]">{row.label}</span>
            <div className="h-2.5 rounded-[2px] bg-[#E8E6DC] overflow-hidden">
              <div
                className={`h-full rounded-[2px] ${row.fillColor} transition-all duration-500`}
                style={{ width: `${row.pct}%` }}
              />
            </div>
            <span className="font-mono text-xs sm:text-sm font-medium text-[#141413] tabular-nums text-right min-w-[82px]">
              {row.consumed}{' '}
              <span className="text-[#5E5F5C] font-normal">/ {row.target}</span>
            </span>
          </div>
        ))}

        {/* Water Row with Interactive Controls */}
        <div className="space-y-2.5 pt-2 border-t border-[#E8E6DC]">
          <div className="grid grid-cols-[68px_1fr_auto] items-center gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#464742]">
              <Droplet className="w-3.5 h-3.5 text-[#1D3557]" aria-hidden="true" />
              Water
            </span>
            <div className="h-2.5 rounded-[2px] bg-[#E8E6DC] overflow-hidden">
              <div
                className="h-full rounded-[2px] bg-[#6C584C] transition-all duration-500"
                style={{ width: `${waterPct}%` }}
              />
            </div>
            <span className="font-mono text-xs sm:text-sm font-medium text-[#141413] tabular-nums text-right min-w-[82px]">
              {(waterMl / 1000).toFixed(1)}{' '}
              <span className="text-[#5E5F5C] font-normal">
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#FDF8F7] hover:bg-[#E3DACC] border border-[#C7C7C0] font-mono text-[11px] font-medium text-[#464742] disabled:opacity-40 transition-colors"
            >
              <Minus className="w-3 h-3" aria-hidden="true" />
              250ml
            </button>
            <button
              type="button"
              aria-label="Add 250ml water"
              disabled={waterBusy}
              onClick={() => onAdjustWater(250)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#141413] hover:bg-[#313030] border border-[#141413] font-mono text-[11px] font-medium text-[#FAF9F5] disabled:opacity-40 transition-colors"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              250ml
            </button>
            <button
              type="button"
              aria-label="Add 500ml water"
              disabled={waterBusy}
              onClick={() => onAdjustWater(500)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#141413] hover:bg-[#313030] border border-[#141413] font-mono text-[11px] font-medium text-[#FAF9F5] disabled:opacity-40 transition-colors"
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
