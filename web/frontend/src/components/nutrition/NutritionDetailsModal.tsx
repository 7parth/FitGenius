import { Sparkles, X } from 'lucide-react'
import RubberSegment from '@/components/ui/RubberSegment'
import { MEAL_SLOTS, type MealIdea, type MealSlot, type NutritionGoal } from './types'

const IDEA_FILTERS = ['All', 'High protein', 'Low carb', '≤20 min'] as const
export type IdeaFilter = (typeof IDEA_FILTERS)[number]

interface NutritionDetailsModalProps {
  open: boolean
  goal: NutritionGoal
  consumedCalories: number
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
  dietPref: string
  targetIdeaMeal: MealSlot
  ideaCravings: string
  ideaFilter: IdeaFilter
  ideas: MealIdea[]
  ideasRationale: string
  ideasEngine?: string
  ideasModel?: string | null
  ideasLoading: boolean
  loggingMeal: boolean
  onClose: () => void
  onChangeTargetIdeaMeal: (slot: MealSlot) => void
  onChangeIdeaCravings: (cravings: string) => void
  onChangeIdeaFilter: (filter: IdeaFilter) => void
  onGenerateIdeas: () => void
  onLogIdea: (idea: MealIdea) => void
}

export function NutritionDetailsModal({
  open,
  goal,
  consumedCalories,
  proteinG,
  carbsG,
  fatG,
  waterMl,
  dietPref,
  targetIdeaMeal,
  ideaCravings,
  ideaFilter,
  ideas,
  ideasRationale,
  ideasEngine,
  ideasModel,
  ideasLoading,
  loggingMeal,
  onClose,
  onChangeTargetIdeaMeal,
  onChangeIdeaCravings,
  onChangeIdeaFilter,
  onGenerateIdeas,
  onLogIdea,
}: NutritionDetailsModalProps) {
  if (!open) return null

  const macroCal = Math.max(1, proteinG * 4 + carbsG * 4 + fatG * 9)
  const pShare = consumedCalories > 0 ? Math.round(((proteinG * 4) / macroCal) * 100) : 0
  const cShare = consumedCalories > 0 ? Math.round(((carbsG * 4) / macroCal) * 100) : 0
  const fShare = consumedCalories > 0 ? Math.max(0, 100 - pShare - cShare) : 0

  const filteredIdeas = ideas.filter((idea) => {
    if (ideaFilter === 'High protein') return idea.protein_g >= 30
    if (ideaFilter === 'Low carb') return idea.carbs_g <= 30
    if (ideaFilter === '≤20 min') return idea.prep_time_minutes <= 20
    return true
  })

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#191919]/45 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Nutrition insights and AI recipe ideas"
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-[#DED9D0] px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#171717]">
              Nutrition Breakdown &amp; AI Meal Ideas
            </h2>
            <p className="font-mono text-xs text-[#68645F] mt-0.5 capitalize">
              Dietary preference: {dietPref.replace(/_/g, ' ')}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close nutrition details"
            onClick={onClose}
            className="p-2 rounded-[4px] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Calorie Distribution Tile Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#68645F]">Protein Share</p>
              <p className="font-display text-xl font-semibold text-[#2F4858] mt-1 tabular-nums">
                {pShare}%
              </p>
              <p className="font-mono text-xs text-[#68645F] tabular-nums">{Math.round(proteinG * 4)} kcal</p>
            </div>
            <div className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#68645F]">Carbs Share</p>
              <p className="font-display text-xl font-semibold text-[#D97850] mt-1 tabular-nums">
                {cShare}%
              </p>
              <p className="font-mono text-xs text-[#68645F] tabular-nums">{Math.round(carbsG * 4)} kcal</p>
            </div>
            <div className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#68645F]">Fat Share</p>
              <p className="font-display text-xl font-semibold text-[#2F5D4A] mt-1 tabular-nums">
                {fShare}%
              </p>
              <p className="font-mono text-xs text-[#68645F] tabular-nums">{Math.round(fatG * 9)} kcal</p>
            </div>
            <div className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#68645F]">Hydration</p>
              <p className="font-display text-xl font-semibold text-[#68645F] mt-1 tabular-nums">
                {(waterMl / 1000).toFixed(1)} L
              </p>
              <p className="font-mono text-xs text-[#68645F] tabular-nums">
                Target {(goal.target_water_ml / 1000).toFixed(1)} L
              </p>
            </div>
          </div>

          {/* AI Meal Ideas Section */}
          <div className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-semibold text-[#171717]">
                    AI Recipe Ideas
                  </h3>
                  {ideasEngine && (
                    <span
                      className={`px-2 py-0.5 rounded-[4px] font-mono text-[10px] font-medium uppercase tracking-wider ${
                        ideasEngine === 'groq' || ideasEngine === 'openai'
                          ? 'bg-[#EBE6DC] text-[#BE603D] border border-[#DED9D0]'
                          : 'bg-[#F8F6F0] text-[#68645F] border border-[#DED9D0]'
                      }`}
                    >
                      {ideasEngine === 'groq'
                        ? `Groq${ideasModel ? ` · ${ideasModel}` : ''}`
                        : ideasEngine === 'openai'
                        ? `OpenAI${ideasModel ? ` · ${ideasModel}` : ''}`
                        : 'Offline Fallback'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#68645F] mt-0.5">
                  Tailored to your remaining macros, {dietPref.replace(/_/g, ' ')} diet, and cravings.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Target meal for ideas"
                  value={targetIdeaMeal}
                  onChange={(e) => onChangeTargetIdeaMeal(e.target.value as MealSlot)}
                  className="rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-1.5 text-xs text-[#171717]"
                >
                  {MEAL_SLOTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onGenerateIdeas}
                  disabled={ideasLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[2px] bg-[#191919] hover:bg-[#D97850] text-[#F8F6F0] text-xs font-medium disabled:opacity-60 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D97850]" aria-hidden="true" />
                  <span>{ideasLoading ? 'Generating…' : ideas.length > 0 ? 'Refresh ideas' : 'Get ideas'}</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="ai-cravings-input" className="sr-only">
                Optional recipe preferences or cravings
              </label>
              <input
                id="ai-cravings-input"
                type="text"
                maxLength={200}
                value={ideaCravings}
                onChange={(e) => onChangeIdeaCravings(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !ideasLoading) {
                    e.preventDefault()
                    onGenerateIdeas()
                  }
                }}
                placeholder="Optional: e.g. high protein, spicy paneer, 15-min prep, no dairy"
                className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2 text-xs text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
              />
            </div>

            {ideas.length > 0 && (
              <>
                <RubberSegment
                  items={[...IDEA_FILTERS]}
                  value={ideaFilter}
                  onChange={(value) => onChangeIdeaFilter(value as IdeaFilter)}
                  aria-label="Filter recipe ideas"
                  size="sm"
                  radius={4}
                  equalSlots={false}
                  trackColor="#F8F6F0"
                  thumbColor="#191919"
                  textColor="#68645F"
                  activeTextColor="#F8F6F0"
                />

                {ideasRationale && (
                  <p className="text-xs text-[#68645F]">{ideasRationale}</p>
                )}

                <div className="space-y-3">
                  {filteredIdeas.map((idea) => (
                    <article
                      key={idea.title}
                      className="rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#171717]">{idea.title}</h4>
                        <span className="shrink-0 font-mono text-xs font-medium text-[#2F5D4A]">
                          {idea.prep_time_minutes} min
                        </span>
                      </div>
                      <p className="text-xs text-[#68645F]">{idea.description}</p>
                      <p className="font-mono text-xs font-medium text-[#BE603D] tabular-nums">
                        {idea.calories} kcal · {idea.protein_g}g P · {idea.carbs_g}g C · {idea.fat_g}g F
                      </p>

                      {idea.ingredients.length > 0 && (
                        <details className="text-xs text-[#68645F]">
                          <summary className="cursor-pointer font-medium text-[#171717] hover:text-[#BE603D]">
                            Ingredients ({idea.ingredients.length})
                          </summary>
                          <ul className="mt-1.5 list-disc pl-5 space-y-0.5 text-[#68645F]">
                            {idea.ingredients.map((ing) => (
                              <li key={ing}>{ing}</li>
                            ))}
                          </ul>
                        </details>
                      )}

                      <button
                        type="button"
                        disabled={loggingMeal}
                        onClick={() => onLogIdea(idea)}
                        className="w-full py-2 rounded-[2px] bg-[#191919] hover:bg-[#D97850] text-[#F8F6F0] text-xs font-medium transition-colors disabled:opacity-60"
                      >
                        + Log this meal
                      </button>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
