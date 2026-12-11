import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { FoodPicker, type FoodDetail } from './FoodPicker'
import { CreateCatalogFood } from './CreateCatalogFood'
import { MEAL_SLOTS, type MealLog, type MealSlot } from './types'

export function CatalogMealForm({
  meal,
  date,
  initialSlot,
  onSaved,
}: {
  meal: MealLog | null
  date: string
  initialSlot: MealSlot
  onSaved: () => void
}) {
  const qc = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)
  const [foodId, setFoodId] = useState(meal?.food_id ?? '')
  const [mode, setMode] = useState<'pick' | 'food' | 'recipe'>('pick')
  const [amount, setAmount] = useState(String(meal?.original_amount ?? 100))
  const [unit, setUnit] = useState(meal?.original_unit ?? 'g')
  const [slot, setSlot] = useState(initialSlot)
  const snapshot = meal?.food_id === foodId ? meal?.food_snapshot : undefined
  const detail = useQuery({
    queryKey: ['food-detail', userId, foodId],
    enabled: Boolean(foodId && !snapshot),
    queryFn: ({ signal }) =>
      api.get<FoodDetail>('/nutrition/foods/' + foodId, { signal }).then((r) => r.data),
  })
  const food = snapshot ?? detail.data
  const grams = Number(amount) * Number(food?.units[unit])
  const save = useMutation({
    mutationFn: () => {
      const body = { food_id: foodId, amount, unit, meal_type: slot, log_date: meal?.log_date ?? date }
      return meal ? api.patch('/nutrition/log/' + meal.id, body) : api.post('/nutrition/log', body)
    },
    onSuccess: () => {
      for (const key of [
        'nutrition-today',
        'nutrition-recent-meals',
        'nutrition-history',
        'food-search',
      ])
        void qc.invalidateQueries({ queryKey: [key] })
      onSaved()
    },
  })
  function choose(id: string) {
    setFoodId(id)
    setUnit('g')
    setAmount('100')
    save.reset()
  }
  if (mode !== 'pick')
    return (
      <CreateCatalogFood
        recipe={mode === 'recipe'}
        onCancel={() => setMode('pick')}
        onSave={(created) => {
          qc.setQueryData(['food-detail', userId, created.id], created)
          void qc.invalidateQueries({ queryKey: ['food-search'] })
          choose(created.id)
          setMode('pick')
        }}
      />
    )
  return (
    <div className="space-y-4 text-sm">
      {!foodId ? (
        <>
          <FoodPicker onSelect={(item) => choose(item.id)} />
          <div className="flex gap-4 border-t border-[#E8E6DC] pt-3 text-[#9E472A] font-medium">
            <button type="button" className="hover:underline" onClick={() => setMode('food')}>Create food</button>
            <button type="button" className="hover:underline" onClick={() => setMode('recipe')}>Create recipe</button>
          </div>
        </>
      ) : (
        <>
          <button type="button" onClick={() => choose('')} className="text-[#9E472A] font-medium hover:underline">
            Choose another food
          </button>
          {detail.isError && !snapshot && <p role="alert" className="text-[#BA1A1A]">{getErrorMessage(detail.error)}</p>}
          {!food && detail.isFetching && <p role="status" className="text-[#5E5F5C]">Loading food…</p>}
          {food && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                save.mutate()
              }}
            >
              <div>
                <h3 className="font-semibold text-base text-[#141413]">{food.name}</h3>
                <p className="font-mono text-xs text-[#5E5F5C]">
                  {food.attribution} · {food.state}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[#464742]">
                  Amount
                  <input
                    className="input mt-1"
                    type="number"
                    step="any"
                    min="0.00000001"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label className="text-[#464742]">
                  Unit
                  <select className="input mt-1" value={unit} onChange={(e) => setUnit(e.target.value)}>
                    {Object.keys(food.units).map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-[#464742]">
                Meal slot
                <select
                  className="input mt-1"
                  value={slot}
                  onChange={(e) => setSlot(e.target.value as MealSlot)}
                >
                  {MEAL_SLOTS.map((s) => (
                    <option value={s.key} key={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              {grams > 0 && Number.isFinite(grams) && (
                <div aria-live="polite" className="space-y-2 rounded-[4px] bg-[#E3DACC] border border-[#C7C7C0] p-3 text-[#141413]">
                  <strong className="font-mono text-xs">
                    {grams.toLocaleString(undefined, { maximumFractionDigits: 3 })} g portion
                  </strong>
                  <div className="grid grid-cols-2 gap-1 font-mono text-xs text-[#464742]">
                    {Object.entries({
                      kcal: 'kcal',
                      protein_g: 'g protein',
                      carbs_g: 'g carbs',
                      fat_g: 'g fat',
                      fiber_g: 'g fiber',
                      sugar_g: 'g sugars',
                      sodium_mg: 'mg sodium',
                    })
                      .filter(([key]) => food.per_100g[key] != null)
                      .map(([key, label]) => (
                        <span key={key}>
                          {((Number(food.per_100g[key]) * grams) / 100).toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}{' '}
                          {label}
                        </span>
                      ))}
                  </div>
                </div>
              )}
              {Object.keys(food.micronutrients).length > 0 && grams > 0 && (
                <details className="text-xs text-[#464742]">
                  <summary className="cursor-pointer font-medium text-[#141413]">Micronutrients in this portion</summary>
                  <dl className="mt-2 grid grid-cols-2 gap-1 font-mono">
                    {Object.entries(food.micronutrients).map(([key, value]) => (
                      <div key={key}>
                        <dt className="inline capitalize">
                          {key.slice(0, key.lastIndexOf('_')).replace(/_/g, ' ')}
                        </dt>{' '}
                        <dd className="inline">
                          {((Number(value) * grams) / 100).toLocaleString(undefined, {
                            maximumFractionDigits: 3,
                          })}{' '}
                          {key.split('_').pop()}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
              {food.source === 'usda' && food.source_id && (
                <p className="font-mono text-xs text-[#5E5F5C]">
                  {food.release} · FDC {food.source_id}
                </p>
              )}
              {save.isError && (
                <p role="alert" className="text-[#BA1A1A]">
                  {getErrorMessage(save.error)}
                </p>
              )}
              <button
                className="w-full rounded-[2px] bg-[#141413] hover:bg-[#313030] px-4 py-2.5 font-medium text-[#FAF9F5] disabled:opacity-50 transition-colors"
                disabled={save.isPending || !(grams > 0)}
              >
                {save.isPending ? 'Saving…' : meal ? 'Save changes' : 'Save meal'}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  )
}
