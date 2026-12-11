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
      bg: 'bg-[#E3DACC]',
      plate: '#FAF9F5',
      accent: '#D97757',
      garnish: '#6C584C',
    },
    lunch: {
      bg: 'bg-[#E8F2EC]',
      plate: '#FAF9F5',
      accent: '#2D6A4F',
      garnish: '#D97757',
    },
    dinner: {
      bg: 'bg-[#E6ECF2]',
      plate: '#FAF9F5',
      accent: '#1D3557',
      garnish: '#2D6A4F',
    },
    snack: {
      bg: 'bg-[#F0EEE6]',
      plate: '#FAF9F5',
      accent: '#6C584C',
      garnish: '#D97757',
    },
  }
  const c = palette[slot] ?? palette.snack

  return (
    <div
      aria-hidden="true"
      className={`w-11 h-11 rounded-[6px] ${c.bg} border border-[#E8E6DC] shrink-0 flex items-center justify-center`}
    >
      <svg viewBox="0 0 36 36" className="w-8 h-8">
        <circle cx="18" cy="18" r="14" fill={c.plate} />
        <circle cx="18" cy="18" r="10.5" fill="#F0EEE6" />
        <ellipse cx="14" cy="18" rx="4.2" ry="5.5" fill={c.accent} />
        <circle cx="22.5" cy="15" r="3.4" fill={c.garnish} />
        <circle cx="21" cy="22" r="2.6" fill="#D97757" />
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
      className="bg-[#F0EEE6] rounded-[6px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-[#E8E6DC]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[4px] bg-[#E3DACC] text-[#141413] flex items-center justify-center">
            <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Meal Log
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 rounded-[2px] bg-[#FDF8F7] hover:bg-[#E3DACC] border border-[#C7C7C0] px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-[#5E5F5C]">Loading meals…</div>
      ) : logs.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center rounded-[4px] border border-dashed border-[#C7C7C0] bg-[#FDF8F7] px-4 py-8">
          <p className="text-sm font-semibold text-[#141413]">No meals logged for this day</p>
          <p className="text-xs text-[#5E5F5C] mt-1 max-w-[260px]">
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
                className="rounded-[4px] bg-[#FDF8F7] hover:bg-[#F7F3F2] border border-[#E8E6DC] px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MealAvatar slot={meal.meal_type} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#141413] truncate">
                      {slotLabel} &middot;{' '}
                      <span className="font-mono tabular-nums">{Math.round(meal.calories)} Cal</span>
                    </p>
                    <p className="text-xs text-[#464742] truncate">{meal.name}{meal.original_amount != null && ` · ${meal.original_amount} ${meal.original_unit}`}</p>
                    <p className="font-mono text-[11px] text-[#5E5F5C] truncate tabular-nums mt-0.5">
                      {Math.round(meal.calories)} kcal · {Math.round(meal.protein_g)}g protein ·{' '}
                      {Math.round(meal.carbs_g)}g carbs · {Math.round(meal.fat_g)}g fat
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {timeLabel && (
                    <span className="font-mono text-[11px] text-[#5E5F5C] tabular-nums">
                      {timeLabel}
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${meal.name}`}
                      onClick={() => onEditMeal(meal)}
                      className="p-1.5 rounded-[2px] text-[#5E5F5C] hover:text-[#141413] hover:bg-[#E3DACC] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${meal.name}`}
                      disabled={isDeleting}
                      onClick={() => onDeleteMeal(meal.id)}
                      className="p-1.5 rounded-[2px] text-[#5E5F5C] hover:text-[#BA1A1A] hover:bg-[#FFDAD6] transition-colors disabled:opacity-50"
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
          className="text-xs font-medium text-[#9E472A] hover:underline self-start"
        >
          +{logs.length - 4} more meals in timeline
        </button>
      )}
    </article>
  )
}
