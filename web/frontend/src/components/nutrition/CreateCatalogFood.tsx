import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { FoodPicker, type FoodDetail, type FoodSummary } from './FoodPicker'

const nutrientFields = {
  kcal: 'Energy (kcal)',
  protein_g: 'Protein (g)',
  carbs_g: 'Carbohydrates (g)',
  fat_g: 'Fat (g)',
  fiber_g: 'Fiber (g)',
  sugar_g: 'Total sugars (g)',
  sodium_mg: 'Sodium (mg)',
}

export function CreateCatalogFood({
  recipe,
  onSave,
  onCancel,
}: {
  recipe: boolean
  onSave: (food: FoodDetail) => void
  onCancel: () => void
}) {
  const [perServing, setPerServing] = useState(false)
  const [items, setItems] = useState<{ food: FoodSummary; grams: string }[]>([])
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api
        .post<FoodDetail>(recipe ? '/nutrition/foods/recipes' : '/nutrition/foods', payload)
        .then((r) => r.data),
    onSuccess: onSave,
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const payload: Record<string, unknown> = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== ''),
    )
    if (recipe) payload.ingredients = items.map(({ food, grams }) => ({ food_id: food.id, grams }))
    mutation.mutate(payload)
  }
  return (
    <form onSubmit={submit} className="space-y-4 text-sm">
      <h3 className="font-semibold">{recipe ? 'Create a private recipe' : 'Create a private food'}</h3>
      <label className="block">
        Name
        <input required maxLength={200} name="name" className="input" />
      </label>
      <label className="block">
        Preparation
        <select name="state" defaultValue={recipe ? 'cooked' : 'unspecified'} className="input">
          {['unspecified', 'raw', 'cooked', 'packaged'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {recipe ? (
        <>
          <h4>Ingredients</h4>
          <FoodPicker
            onSelect={(food) =>
              setItems((prev) =>
                prev.some((i) => i.food.id === food.id) ? prev : [...prev, { food, grams: '' }],
              )
            }
          />
          {items.map(({ food, grams }) => (
            <div key={food.id} className="flex items-end gap-2">
              <label className="flex-1">
                {food.name} (g)
                <input
                  type="number"
                  step="any"
                  min="0.00000001"
                  required
                  className="input"
                  value={grams}
                  onChange={(e) =>
                    setItems(
                      items.map((i) => (i.food.id === food.id ? { ...i, grams: e.target.value } : i)),
                    )
                  }
                />
              </label>
              <button type="button" onClick={() => setItems(items.filter((i) => i.food.id !== food.id))}>
                Remove
              </button>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <label>
              Finished weight (g)
              <input
                className="input"
                type="number"
                name="yield_g"
                required
                min="0.00000001"
                step="any"
              />
            </label>
            <label>
              Servings
              <input className="input" type="number" name="servings" required min="1" step="1" />
            </label>
          </div>
        </>
      ) : (
        <>
          <label className="block">
            Nutrients entered
            <select
              className="input"
              value={perServing ? 'serving' : '100'}
              onChange={(e) => setPerServing(e.target.value === 'serving')}
            >
              <option value="100">Per 100 g</option>
              <option value="serving">Per serving</option>
            </select>
          </label>
          {perServing && (
            <label className="block">
              Serving weight (g)
              <input
                className="input"
                name="serving_g"
                type="number"
                min="0.00000001"
                step="any"
                required
              />
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(nutrientFields).map(([key, label], index) => (
              <label key={key}>
                {label}
                {index >= 4 && ' (optional)'}
                <input
                  className="input"
                  name={key}
                  type="number"
                  required={index < 4}
                  min="0"
                  step="any"
                />
              </label>
            ))}
          </div>
        </>
      )}
      {mutation.isError && (
        <p role="alert" className="text-[#BA1A1A]">
          {getErrorMessage(mutation.error)}
        </p>
      )}
      <div className="flex justify-end items-center gap-4">
        <button type="button" onClick={onCancel} className="text-[#464742] hover:text-[#141413]">
          Back
        </button>
        <button
          className="rounded-[2px] bg-[#141413] hover:bg-[#313030] px-4 py-2 font-medium text-[#FAF9F5] disabled:opacity-50 transition-colors"
          disabled={mutation.isPending || (recipe && items.length === 0)}
        >
          {mutation.isPending ? 'Saving…' : recipe ? 'Save recipe' : 'Save food'}
        </button>
      </div>
    </form>
  )
}
