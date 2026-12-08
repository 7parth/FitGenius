import { ArrowRight, Pencil, Trash2, UtensilsCrossed } from 'lucide-react'
import {
  formatMealSlotLabel,
  formatMealTime,
  type MealLog,
  type MealSlot,
} from './types'

interface MealLogCardProps {
  logs: MealLog[]
  isLoading: boolean
  isDeleting: boolean
  onEditMeal: (meal: MealLog) => void
  onDeleteMeal: (id: string) => void
  onViewAll: () => void
}

function MealAvatar({ slot }: { slot: MealSlot }) {
  const palette: Record<
    MealSlot,
    { bg: string; plate: string; accent: string; garnish: string }
  > = {
    breakfast: {
      bg: 'from-[#FDBA74]/25 to-[#F59E0B]/10',
      plate: '#FDE68A',
      accent: '#F59E0B',
      garnish: '#EC4899',
    },
    lunch: {
      bg: 'from-[#86EFAC]/25 to-[#10B981]/10',
      plate: '#F3F4F6',
      accent: '#D97706',
      garnish: '#22C55E',
    },
    dinner: {
      bg: 'from-[#93C5FD]/25 to-[#3B82F6]/10',
      plate: '#E5E7EB',
      accent: '#EA580C',
      garnish: '#34D399',
    },
    snack: {
      bg: 'from-[#F9A8D4]/25 to-[#8B5CF6]/10',
      plate: '#F5F3FF',
      accent: '#A855F7',
      garnish: '#F43F5E',
    },
  }
  const c = palette[slot] ?? palette.snack

  return (
    <div
      aria-hidden="true"
      className={`w-11 h-11 rounded-full bg-gradient-to-br ${c.bg} border border-white/[0.1] shrink-0 flex items-center justify-center`}
    >
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        <circle cx="18" cy="18" r="14" fill={c.plate} fillOpacity="0.16" />
        <circle cx="18" cy="18" r="10.5" fill={c.plate} fillOpacity="0.9" />
        <ellipse cx="14" cy="18" rx="4.2" ry="5.5" fill={c.accent} />
        <circle cx="22.5" cy="15" r="3.4" fill={c.garnish} />
        <circle cx="21" cy="22" r="2.6" fill="#FBBF24" />
      </svg>
    </div>
  )
}

export function MealLogCard({
  logs,
  isLoading,
  isDeleting,
  onEditMeal,
  onDeleteMeal,
  onViewAll,
}: MealLogCardProps) {
  // Display latest logged meals first (up to 4 cleanly in card view)
  const visibleLogs = [...logs].reverse().slice(0, 4)

  return (
    <article
      aria-label="Meal Log"
      className="glass-card rounded-[24px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-white/[0.08]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-[#93D5FF]/15 text-[#93D5FF] flex items-center justify-center">
            <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-base md:text-lg font-semibold text-white">
            Meal Log
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] transition-colors"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-[#9CA3AF]">Loading meals…</div>
      ) : logs.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.02] px-4 py-8">
          <p className="text-sm font-semibold text-white">No meals logged for this day</p>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-[260px]">
            Use &ldquo;+ Log meal&rdquo; or &ldquo;Scan barcode&rdquo; above to add today&apos;s entries.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5 flex-1">
          {visibleLogs.map((meal) => {
            const slotLabel = formatMealSlotLabel(meal.meal_type)
            const timeLabel = formatMealTime(meal.created_at)
            return (
              <li
                key={meal.id}
                className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MealAvatar slot={meal.meal_type} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {slotLabel} &middot;{' '}
                      <span className="tabular-nums">{Math.round(meal.calories)} Cal</span>
                    </p>
                    <p className="text-xs text-[#D1D5DB] truncate">{meal.name}{meal.original_amount != null && ` · ${meal.original_amount} ${meal.original_unit}`}</p>
                    <p className="text-[11px] text-[#9CA3AF] truncate tabular-nums mt-0.5">
                      {Math.round(meal.calories)} kcal · {Math.round(meal.protein_g)}g protein ·{' '}
                      {Math.round(meal.carbs_g)}g carbs · {Math.round(meal.fat_g)}g fat
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {timeLabel && (
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      {timeLabel}
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${meal.name}`}
                      onClick={() => onEditMeal(meal)}
                      className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#93D5FF] hover:bg-white/[0.08] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${meal.name}`}
                      disabled={isDeleting}
                      onClick={() => onDeleteMeal(meal.id)}
                      className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F87171] hover:bg-[#F87171]/15 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {logs.length > 4 && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-medium text-[#93D5FF] hover:underline self-start"
        >
          +{logs.length - 4} more meals in timeline
        </button>
      )}
    </article>
  )
}
