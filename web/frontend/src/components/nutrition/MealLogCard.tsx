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
      bg: 'bg-[#EBE6DC]',
      plate: '#F8F6F0',
      accent: '#D97850',
      garnish: '#68645F',
    },
    lunch: {
      bg: 'bg-[#E7EFEA]',
      plate: '#F8F6F0',
      accent: '#2F5D4A',
      garnish: '#D97850',
    },
    dinner: {
      bg: 'bg-[#E6ECF0]',
      plate: '#F8F6F0',
      accent: '#2F4858',
      garnish: '#2F5D4A',
    },
    snack: {
      bg: 'bg-[#F1EEE6]',
      plate: '#F8F6F0',
      accent: '#68645F',
      garnish: '#D97850',
    },
  }
  const c = palette[slot] ?? palette.snack

  return (
    <div
      aria-hidden="true"
      className={`w-11 h-11 rounded-[6px] ${c.bg} border border-[#DED9D0] shrink-0 flex items-center justify-center`}
    >
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        <circle cx="18" cy="18" r="14" fill={c.plate} />
        <circle cx="18" cy="18" r="10.5" fill="#F1EEE6" />
        <ellipse cx="14" cy="18" rx="4.2" ry="5.5" fill={c.accent} />
        <circle cx="22.5" cy="15" r="3.4" fill={c.garnish} />
        <circle cx="21" cy="22" r="2.6" fill="#D97850" />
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
      className="bg-[#F1EEE6] rounded-[6px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-[#DED9D0]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[4px] bg-[#EBE6DC] text-[#171717] border border-[#DED9D0] flex items-center justify-center">
            <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-xl font-semibold text-[#171717]">
            Meal Log
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] px-3 py-1.5 text-xs font-medium text-[#171717] transition-colors"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-[#68645F]">Loading meals…</div>
      ) : logs.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center rounded-[4px] border border-dashed border-[#DED9D0] bg-[#F8F6F0] px-4 py-8">
          <p className="text-sm font-semibold text-[#171717]">No meals logged for this day</p>
          <p className="text-xs text-[#68645F] mt-1 max-w-[260px]">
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
                className="rounded-[4px] bg-[#F8F6F0] hover:bg-[#EBE6DC]/60 border border-[#DED9D0] px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MealAvatar slot={meal.meal_type} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#171717] truncate">
                      {slotLabel} &middot;{' '}
                      <span className="font-mono tabular-nums">{Math.round(meal.calories)} Cal</span>
                    </p>
                    <p className="text-xs text-[#68645F] truncate">{meal.name}{meal.original_amount != null && ` · ${meal.original_amount} ${meal.original_unit}`}</p>
                    <p className="font-mono text-[11px] text-[#68645F] truncate tabular-nums mt-0.5">
                      {Math.round(meal.calories)} kcal · {Math.round(meal.protein_g)}g protein ·{' '}
                      {Math.round(meal.carbs_g)}g carbs · {Math.round(meal.fat_g)}g fat
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {timeLabel && (
                    <span className="font-mono text-[11px] text-[#68645F] tabular-nums">
                      {timeLabel}
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${meal.name}`}
                      onClick={() => onEditMeal(meal)}
                      className="p-1.5 rounded-[2px] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${meal.name}`}
                      disabled={isDeleting}
                      onClick={() => onDeleteMeal(meal.id)}
                      className="p-1.5 rounded-[2px] text-[#68645F] hover:text-[#7A231D] hover:bg-[#F6E2DF] transition-colors disabled:opacity-50"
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
          className="text-xs font-medium text-[#BE603D] hover:underline self-start"
        >
          +{logs.length - 4} more meals in timeline
        </button>
      )}
    </article>
  )
}
