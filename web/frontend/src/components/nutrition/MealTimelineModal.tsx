import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { formatMealTime, MEAL_SLOTS, type MealLog, type MealSlot } from './types'

interface MealTimelineModalProps {
  open: boolean
  selectedDate: string
  logs: MealLog[]
  isDeleting: boolean
  onClose: () => void
  onAddForSlot: (slot: MealSlot) => void
  onEditMeal: (meal: MealLog) => void
  onDeleteMeal: (id: string) => void
}

export function MealTimelineModal({
  open,
  selectedDate,
  logs,
  isDeleting,
  onClose,
  onAddForSlot,
  onEditMeal,
  onDeleteMeal,
}: MealTimelineModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Daily meal timeline"
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[6px] bg-[#FAF9F5] border border-[#C7C7C0] shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-[#E8E6DC] px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141413]">
              Daily Meal Timeline
            </h2>
            <p className="font-mono text-xs text-[#5E5F5C] mt-0.5">
              {logs.length} {logs.length === 1 ? 'entry' : 'entries'} logged for{' '}
              {selectedDate}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close meal timeline"
            onClick={onClose}
            className="p-2 rounded-[4px] text-[#5E5F5C] hover:text-[#141413] hover:bg-[#E3DACC] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {MEAL_SLOTS.map((slot) => {
            const slotLogs = logs.filter((item) => item.meal_type === slot.key)
            const slotCalories = slotLogs.reduce((sum, item) => sum + item.calories, 0)

            return (
              <div
                key={slot.key}
                className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="material-symbols-outlined text-lg text-[#9E472A]"
                      aria-hidden="true"
                    >
                      {slot.icon}
                    </span>
                    <h3 className="font-display text-base font-semibold text-[#141413]">
                      {slot.label}
                    </h3>
                    {slotLogs.length > 0 && (
                      <span className="font-mono text-xs text-[#5E5F5C] tabular-nums">
                        {Math.round(slotCalories)} kcal
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddForSlot(slot.key)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9E472A] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add {slot.label.toLowerCase()}
                  </button>
                </div>

                {slotLogs.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onAddForSlot(slot.key)}
                    className="w-full py-2.5 px-3.5 rounded-[4px] border border-dashed border-[#C7C7C0] bg-[#FDF8F7] text-xs text-[#5E5F5C] hover:text-[#141413] hover:border-[#9E472A] text-left transition-colors"
                  >
                    Nothing logged for {slot.label.toLowerCase()} yet — click to add
                  </button>
                ) : (
                  <ul className="divide-y divide-[#E8E6DC]">
                    {slotLogs.map((meal) => (
                      <li
                        key={meal.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-[#141413] truncate">
                              {meal.name}
                            </p>
                            {meal.created_at && (
                              <span className="font-mono text-[11px] text-[#5E5F5C] tabular-nums shrink-0">
                                {formatMealTime(meal.created_at)}
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-[#5E5F5C] tabular-nums mt-0.5">
                            {Math.round(meal.calories)} kcal · {Math.round(meal.protein_g)}g protein ·{' '}
                            {Math.round(meal.carbs_g)}g carbs · {Math.round(meal.fat_g)}g fat
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Edit ${meal.name} in timeline`}
                            onClick={() => onEditMeal(meal)}
                            className="p-1.5 rounded-[2px] text-[#5E5F5C] hover:text-[#141413] hover:bg-[#E3DACC] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${meal.name} from timeline`}
                            disabled={isDeleting}
                            onClick={() => onDeleteMeal(meal.id)}
                            className="p-1.5 rounded-[2px] text-[#5E5F5C] hover:text-[#BA1A1A] hover:bg-[#FFDAD6] transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
