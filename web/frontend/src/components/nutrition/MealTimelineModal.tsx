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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Daily meal timeline"
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[24px] bg-[#121622] border border-white/[0.1] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Daily Meal Timeline
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              {logs.length} {logs.length === 1 ? 'entry' : 'entries'} logged for{' '}
              {selectedDate}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close meal timeline"
            onClick={onClose}
            className="p-2 rounded-xl text-[#9CA3AF] hover:text-white hover:bg-white/[0.08] transition-colors"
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
                className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="material-symbols-outlined text-lg text-[#93D5FF]"
                      aria-hidden="true"
                    >
                      {slot.icon}
                    </span>
                    <h3 className="font-display text-sm font-semibold text-white">
                      {slot.label}
                    </h3>
                    {slotLogs.length > 0 && (
                      <span className="text-xs text-[#9CA3AF] tabular-nums">
                        {Math.round(slotCalories)} kcal
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddForSlot(slot.key)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#93D5FF] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add {slot.label.toLowerCase()}
                  </button>
                </div>

                {slotLogs.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onAddForSlot(slot.key)}
                    className="w-full py-2.5 px-3.5 rounded-xl border border-dashed border-white/[0.12] text-xs text-[#9CA3AF] hover:text-white hover:border-[#93D5FF]/40 text-left transition-colors"
                  >
                    Nothing logged for {slot.label.toLowerCase()} yet — click to add
                  </button>
                ) : (
                  <ul className="divide-y divide-white/[0.06]">
                    {slotLogs.map((meal) => (
                      <li
                        key={meal.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-white truncate">
                              {meal.name}
                            </p>
                            {meal.created_at && (
                              <span className="text-[11px] text-[#9CA3AF] tabular-nums shrink-0">
                                {formatMealTime(meal.created_at)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#9CA3AF] tabular-nums mt-0.5">
                            {Math.round(meal.calories)} kcal · {Math.round(meal.protein_g)}g protein ·{' '}
                            {Math.round(meal.carbs_g)}g carbs · {Math.round(meal.fat_g)}g fat
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Edit ${meal.name} in timeline`}
                            onClick={() => onEditMeal(meal)}
                            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#93D5FF] hover:bg-white/[0.08] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${meal.name} from timeline`}
                            disabled={isDeleting}
                            onClick={() => onDeleteMeal(meal.id)}
                            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F87171] hover:bg-[#F87171]/15 transition-colors disabled:opacity-50"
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
