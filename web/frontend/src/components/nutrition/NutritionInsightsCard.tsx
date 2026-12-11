import { ArrowRight, Droplet, Lightbulb, Sparkles, TrendingUp } from 'lucide-react'

interface NutritionInsightsCardProps {
  consumedCalories: number
  targetCalories: number
  proteinG: number
  targetProteinG: number
  waterMl: number
  targetWaterMl: number
  mealCount: number
  onViewDetails: () => void
}

export function NutritionInsightsCard({
  consumedCalories,
  targetCalories,
  proteinG,
  targetProteinG,
  waterMl,
  targetWaterMl,
  mealCount,
  onViewDetails,
}: NutritionInsightsCardProps) {
  const safeProtTarget = Math.max(1, targetProteinG)
  const protPct = Math.round((proteinG / safeProtTarget) * 100)
  const protRemaining = Math.max(0, Math.round(targetProteinG - proteinG))

  const waterL = waterMl / 1000
  const targetL = targetWaterMl / 1000
  const waterPct = targetWaterMl > 0 ? Math.round((waterMl / targetWaterMl) * 100) : 0
  const waterGapL = Math.max(0, (targetWaterMl - waterMl) / 1000)

  const calRemaining = Math.max(0, targetCalories - consumedCalories)

  const proteinInsight =
    mealCount === 0
      ? {
          title: 'Start your protein baseline',
          body: `Aim for ~${Math.round(safeProtTarget / 4)}g+ protein in your first meal today.`,
        }
      : protPct >= 85
      ? {
          title: 'Great protein intake!',
          body: "You're on track to meet your protein goal.",
        }
      : {
          title: `Add ${protRemaining}g more protein`,
          body: `Currently at ${protPct}% of your ${targetProteinG}g daily protein target.`,
        }

  const waterInsight =
    waterPct >= 85
      ? {
          title: 'Strong hydration pace!',
          body: `${waterL.toFixed(1)} / ${targetL.toFixed(1)} L logged today.`,
        }
      : {
          title: 'Increase water intake',
          body:
            waterMl === 0
              ? `Aim for ${targetL.toFixed(1)} L today using quick +250 ml logging.`
              : `Log ${waterGapL.toFixed(1)} L more to hit your ${targetL.toFixed(1)} L target.`,
        }

  const guidanceInsight =
    consumedCalories > targetCalories
      ? {
          title: 'Slightly over calorie goal',
          body: `${Math.round(consumedCalories - targetCalories)} Cal above target — focus on light hydration.`,
        }
      : {
          title: 'Try more fibre-rich foods',
          body:
            calRemaining > 0
              ? `${calRemaining.toLocaleString()} Cal remaining — add fruits, vegetables or whole grains.`
              : 'Target calories met cleanly with balanced whole foods.',
        }

  const items = [
    {
      icon: TrendingUp,
      color: 'text-[#2F4858]',
      bg: 'bg-[#2F4858]/10',
      ...proteinInsight,
    },
    {
      icon: Droplet,
      color: 'text-[#68645F]',
      bg: 'bg-[#EBE6DC]',
      ...waterInsight,
    },
    {
      icon: Sparkles,
      color: 'text-[#BE603D]',
      bg: 'bg-[#D97850]/15',
      ...guidanceInsight,
    },
  ]

  return (
    <article
      aria-label="Nutrition Insights"
      className="bg-[#F1EEE6] rounded-[6px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-[#DED9D0]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[4px] bg-[#EBE6DC] text-[#BE603D] border border-[#DED9D0] flex items-center justify-center">
            <Lightbulb className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl font-semibold text-[#171717]">
            Nutrition Insights
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewDetails}
          className="inline-flex items-center gap-1 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] px-3 py-1.5 text-xs font-medium text-[#171717] transition-colors"
        >
          <span>View Details</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className="rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-3 flex items-start gap-3"
            >
              <span
                className={`w-7 h-7 rounded-[4px] ${item.bg} ${item.color} shrink-0 flex items-center justify-center mt-0.5`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#171717] leading-snug">
                  {item.title}
                </p>
                <p className="text-xs text-[#68645F] mt-0.5 leading-relaxed">
                  {item.body}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </article>
  )
}
