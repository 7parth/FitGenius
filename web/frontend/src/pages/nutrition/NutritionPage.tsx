import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getErrorMessage, nutritionApi } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'

type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

interface MealLog {
  id: string
  log_date: string
  meal_type: MealSlot
  name: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

interface MealIdea {
  title: string
  description: string
  meal_type: MealSlot
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  prep_time_minutes: number
  ingredients: string[]
  dietary_tags: string[]
}

const SLOTS: { key: MealSlot; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'wb_twilight' },
  { key: 'lunch', label: 'Lunch', icon: 'lunch_dining' },
  { key: 'dinner', label: 'Dinner', icon: 'dinner_dining' },
  { key: 'snack', label: 'Snack', icon: 'bakery_dining' },
]

const IDEA_FILTERS = ['All', 'High protein', 'Low carb', '≤20 min'] as const

type IdeaFilter = (typeof IDEA_FILTERS)[number]

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const dt = new Date(`${iso}T00:00:00`)
  dt.setDate(dt.getDate() + deltaDays)
  return dt.toISOString().slice(0, 10)
}

export default function NutritionPage() {
  const qc = useQueryClient()
  const [selectedDate, setSelectedDate] = useState(todayIsoDate())
  const [mealModalOpen, setMealModalOpen] = useState(false)
  const [goalsModalOpen, setGoalsModalOpen] = useState(false)
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false)

  // Meal log form state
  const [mealName, setMealName] = useState('')
  const [mealType, setMealType] = useState<MealSlot>('breakfast')
  const [calories, setCalories] = useState('')
  const [proteinG, setProteinG] = useState('')
  const [carbsG, setCarbsG] = useState('')
  const [fatG, setFatG] = useState('')

  // Goals form state
  const [goalCals, setGoalCals] = useState('2200')
  const [goalProtein, setGoalProtein] = useState('150')
  const [goalCarbs, setGoalCarbs] = useState('220')
  const [goalFat, setGoalFat] = useState('70')
  const [dietPref, setDietPref] = useState('balanced')

  // AI Recipe ideas state
  const [ideaFilter, setIdeaFilter] = useState<IdeaFilter>('All')
  const [targetIdeaMeal, setTargetIdeaMeal] = useState<MealSlot>('lunch')
  const [ideas, setIdeas] = useState<MealIdea[]>([])
  const [ideasRationale, setIdeasRationale] = useState('')

  // Barcode lookup state
  const [barcodeInput, setBarcodeInput] = useState('')
  const [barcodeServingG, setBarcodeServingG] = useState('100')
  const [barcodeLoading, setBarcodeLoading] = useState(false)
  const [barcodeError, setBarcodeError] = useState('')
  const [barcodeResult, setBarcodeResult] = useState<{
    name: string
    calPer100: number
    pPer100: number
    cPer100: number
    fPer100: number
  } | null>(null)

  const summaryQuery = useQuery({
    queryKey: ['nutrition-today', selectedDate],
    queryFn: () => nutritionApi.getTodaySummary(selectedDate),
  })

  useEffect(() => {
    if (summaryQuery.data?.goal) {
      const g = summaryQuery.data.goal
      setGoalCals(String(g.target_calories ?? 2200))
      setGoalProtein(String(g.target_protein_g ?? 150))
      setGoalCarbs(String(g.target_carbs_g ?? 220))
      setGoalFat(String(g.target_fat_g ?? 70))
      setDietPref(g.dietary_preference ?? 'balanced')
    }
  }, [summaryQuery.data?.goal])

  useEffect(() => {
    const anyModal = mealModalOpen || goalsModalOpen || barcodeModalOpen
    if (!anyModal) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMealModalOpen(false)
        setGoalsModalOpen(false)
        setBarcodeModalOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mealModalOpen, goalsModalOpen, barcodeModalOpen])

  const logMealMutation = useMutation({
    mutationFn: (payload: {
      name: string
      meal_type: MealSlot
      calories: number
      protein_g: number
      carbs_g: number
      fat_g: number
    }) => nutritionApi.logMeal({ ...payload, log_date: selectedDate }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-today'] })
      setMealModalOpen(false)
      setMealName('')
      setCalories('')
      setProteinG('')
      setCarbsG('')
      setFatG('')
      toast.success('Meal logged.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMealMutation = useMutation({
    mutationFn: (id: string) => nutritionApi.deleteLog(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-today'] })
      toast.success('Meal removed.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const updateGoalsMutation = useMutation({
    mutationFn: () =>
      nutritionApi.updateGoals({
        target_calories: Number(goalCals) || 2200,
        target_protein_g: Number(goalProtein) || 150,
        target_carbs_g: Number(goalCarbs) || 220,
        target_fat_g: Number(goalFat) || 70,
        dietary_preference: dietPref,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-today'] })
      setGoalsModalOpen(false)
      toast.success('Daily macro targets updated.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const ideasMutation = useMutation({
    mutationFn: () => nutritionApi.getAiRecommendations(targetIdeaMeal, 700),
    onSuccess: (res) => {
      setIdeas(res.recommendations ?? [])
      setIdeasRationale(res.rationale ?? '')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const handleMealSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!mealName.trim() || !calories) return
    logMealMutation.mutate({
      name: mealName.trim(),
      meal_type: mealType,
      calories: Math.max(1, Math.round(Number(calories))),
      protein_g: Math.max(0, Number(proteinG) || 0),
      carbs_g: Math.max(0, Number(carbsG) || 0),
      fat_g: Math.max(0, Number(fatG) || 0),
    })
  }

  const lookupBarcode = async (e: FormEvent) => {
    e.preventDefault()
    const clean = barcodeInput.trim()
    if (!clean) return
    setBarcodeLoading(true)
    setBarcodeError('')
    setBarcodeResult(null)
    try {
      const resp = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`)
      const json = await resp.json()
      if (json.status !== 1 || !json.product) {
        setBarcodeError('Product not found in Open Food Facts. You can enter macros manually.')
        return
      }
      const p = json.product
      const nut = p.nutriments || {}
      setBarcodeResult({
        name: p.product_name || p.generic_name || `Product ${clean}`,
        calPer100: Number(nut['energy-kcal_100g'] ?? nut['energy-kcal'] ?? 0),
        pPer100: Number(nut.proteins_100g ?? 0),
        cPer100: Number(nut.carbohydrates_100g ?? 0),
        fPer100: Number(nut.fat_100g ?? 0),
      })
    } catch {
      setBarcodeError('Could not reach Open Food Facts lookup service.')
    } finally {
      setBarcodeLoading(false)
    }
  }

  const applyBarcodeToMealModal = () => {
    if (!barcodeResult) return
    const factor = (Number(barcodeServingG) || 100) / 100
    setMealName(barcodeResult.name)
    setCalories(String(Math.max(1, Math.round(barcodeResult.calPer100 * factor))))
    setProteinG(String(Math.round(barcodeResult.pPer100 * factor)))
    setCarbsG(String(Math.round(barcodeResult.cPer100 * factor)))
    setFatG(String(Math.round(barcodeResult.fPer100 * factor)))
    setBarcodeModalOpen(false)
    setMealModalOpen(true)
  }

  const summary = summaryQuery.data
  const logs: MealLog[] = summary?.logs ?? []
  const goal = summary?.goal ?? {
    target_calories: 2200,
    target_protein_g: 150,
    target_carbs_g: 220,
    target_fat_g: 70,
    dietary_preference: 'balanced',
  }

  const totalCalories = Math.round(summary?.total_calories ?? 0)
  const totalProtein = Math.round(summary?.total_protein_g ?? 0)
  const totalCarbs = Math.round(summary?.total_carbs_g ?? 0)
  const totalFat = Math.round(summary?.total_fat_g ?? 0)

  const filteredIdeas = ideas.filter((idea) => {
    if (ideaFilter === 'High protein') return idea.protein_g >= 30
    if (ideaFilter === 'Low carb') return idea.carbs_g <= 30
    if (ideaFilter === '≤20 min') return idea.prep_time_minutes <= 20
    return true
  })

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Date Stepper + Action Buttons */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-label-sm uppercase tracking-wider text-primary font-semibold">
            Daily Intake &amp; Macro Planner
          </p>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface mt-1">
            Nutrition &amp; macros
          </h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Track daily calories and macros, scan packaged labels, and log balanced meals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Stepper */}
          <div className="inline-flex items-center rounded-xl bg-surface-container-low border border-outline-variant/30 p-1">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
              aria-label="Previous day"
              className="p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">chevron_left</span>
            </button>
            <input
              type="date"
              aria-label="Selected nutrition date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="bg-transparent px-2 text-label-lg font-medium text-on-surface focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
              aria-label="Next day"
              className="p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">chevron_right</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBarcodeModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface text-label-lg font-medium"
          >
            <span className="material-symbols-outlined text-lg text-secondary" aria-hidden="true">
              qr_code_scanner
            </span>
            <span>Scan barcode</span>
          </button>

          <button
            type="button"
            onClick={() => setGoalsModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface text-label-lg font-medium"
          >
            <span className="material-symbols-outlined text-lg text-tertiary" aria-hidden="true">tune</span>
            <span>Edit goals</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMealType('breakfast')
              setMealModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-on-primary hover:brightness-110 font-semibold text-label-lg shadow-[0_0_16px_rgba(0,240,255,0.28)]"
          >
            + Log meal
          </button>
        </div>
      </header>

      {/* 4 Bento Macro KPI Cards */}
      <section aria-label="Macro summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MacroKpi
          label="Calories"
          consumed={totalCalories}
          target={goal.target_calories}
          unit="kcal"
          barClass="bg-primary"
          badgeClass="bg-primary-container text-on-primary-container"
        />
        <MacroKpi
          label="Protein"
          consumed={totalProtein}
          target={goal.target_protein_g}
          unit="g"
          barClass="bg-secondary"
          badgeClass="bg-secondary-container text-on-secondary-container"
        />
        <MacroKpi
          label="Carbs"
          consumed={totalCarbs}
          target={goal.target_carbs_g}
          unit="g"
          barClass="bg-primary"
          badgeClass="bg-primary-container text-on-primary-container"
        />
        <MacroKpi
          label="Fat"
          consumed={totalFat}
          target={goal.target_fat_g}
          unit="g"
          barClass="bg-tertiary"
          badgeClass="bg-tertiary-container text-on-tertiary-container"
        />
      </section>

      {/* Main 65 / 35 Bento Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Daily Meal Timeline */}
        <section className="lg:col-span-8 rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Daily Meal Timeline</h2>
              <p className="text-body-sm text-on-surface-variant">
                {logs.length} {logs.length === 1 ? 'entry' : 'entries'} logged for {selectedDate}
              </p>
            </div>
          </div>

          {summaryQuery.isLoading ? (
            <div className="py-12 flex justify-center"><LoadingSpinner /></div>
          ) : summaryQuery.isError ? (
            <div role="alert" className="rounded-xl bg-error-container p-4 text-sm text-on-error-container">
              Could not load nutrition summary: {getErrorMessage(summaryQuery.error)}
            </div>
          ) : (
            <div className="space-y-4">
              {logs.length === 0 && (
                <div className="rounded-xl border border-dashed border-outline-variant/50 bg-surface-container p-6 text-center">
                  <p className="text-title-md text-on-surface">No meals logged for this day</p>
                  <p className="text-body-sm text-on-surface-variant mt-1">
                    Click &ldquo;+ Log meal&rdquo; or pick a meal slot below to start tracking.
                  </p>
                </div>
              )}

              {SLOTS.map((slot) => {
                const slotLogs = logs.filter((item) => item.meal_type === slot.key)
                const slotCalories = slotLogs.reduce((sum, item) => sum + item.calories, 0)

                return (
                  <div
                    key={slot.key}
                    className="rounded-xl bg-surface-container border border-outline-variant/25 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-lg text-primary" aria-hidden="true">
                          {slot.icon}
                        </span>
                        <h3 className="font-headline text-title-md text-on-surface">{slot.label}</h3>
                        {slotLogs.length > 0 && (
                          <span className="text-label-sm text-on-surface-variant tabular-nums">
                            {slotCalories} kcal
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMealType(slot.key)
                          setMealModalOpen(true)
                        }}
                        className="text-label-sm font-semibold text-primary hover:underline"
                      >
                        + Add {slot.label.toLowerCase()}
                      </button>
                    </div>

                    {slotLogs.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMealType(slot.key)
                          setMealModalOpen(true)
                        }}
                        className="w-full py-3 px-4 rounded-lg border border-dashed border-outline-variant/35 text-body-sm text-on-surface-variant hover:text-on-surface hover:border-primary/40 transition-colors text-left"
                      >
                        Nothing logged for {slot.label.toLowerCase()} yet — click to add
                      </button>
                    ) : (
                      <ul className="divide-y divide-outline-variant/20">
                        {slotLogs.map((meal) => (
                          <li key={meal.id} className="py-3 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-title-md text-on-surface truncate">{meal.name}</p>
                              <p className="text-body-sm text-on-surface-variant tabular-nums mt-0.5">
                                {meal.calories} kcal · {Math.round(meal.protein_g)}g protein ·{' '}
                                {Math.round(meal.carbs_g)}g carbs · {Math.round(meal.fat_g)}g fat
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete ${meal.name}`}
                              disabled={deleteMealMutation.isPending}
                              onClick={() => deleteMealMutation.mutate(meal.id)}
                              className="p-2 rounded-lg text-on-surface-variant hover:text-on-error hover:bg-error-container/40 transition-colors"
                            >
                              <span className="material-symbols-outlined text-base" aria-hidden="true">delete</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Right: Recipe Ideas + Daily Targets */}
        <div className="lg:col-span-4 space-y-6">
          {/* AI Recipe Ideas Card */}
          <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">Recipe Ideas</h2>
                <p className="text-body-sm text-on-surface-variant">
                  Matched to your dietary preference ({dietPref.replace(/_/g, ' ')})
                </p>
              </div>
              <select
                aria-label="Target meal for ideas"
                value={targetIdeaMeal}
                onChange={(e) => setTargetIdeaMeal(e.target.value as MealSlot)}
                className="rounded-lg bg-surface-container-high border border-outline-variant/30 px-2.5 py-1.5 text-label-sm text-on-surface"
              >
                {SLOTS.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => ideasMutation.mutate()}
              disabled={ideasMutation.isPending}
              className="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary font-semibold text-label-lg hover:brightness-110 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">auto_awesome</span>
              <span>{ideasMutation.isPending ? 'Finding ideas…' : 'Get ideas'}</span>
            </button>

            {ideas.length > 0 && (
              <>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter recipe ideas">
                  {IDEA_FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setIdeaFilter(f)}
                      aria-pressed={ideaFilter === f}
                      className={`px-2.5 py-1 rounded-full text-label-sm font-medium transition-colors ${
                        ideaFilter === f
                          ? 'bg-primary-container text-on-primary-container border border-primary/30'
                          : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {ideasRationale && (
                  <p className="text-body-sm text-on-surface-variant">{ideasRationale}</p>
                )}

                <div className="space-y-3">
                  {filteredIdeas.map((idea) => (
                    <article
                      key={idea.title}
                      className="rounded-xl bg-surface-container border border-outline-variant/25 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-title-md text-on-surface">{idea.title}</h3>
                        <span className="shrink-0 text-label-sm text-secondary font-medium">
                          {idea.prep_time_minutes} min
                        </span>
                      </div>
                      <p className="text-body-sm text-on-surface-variant">{idea.description}</p>
                      <p className="text-label-sm text-primary font-medium tabular-nums">
                        {idea.calories} kcal · {idea.protein_g}g P · {idea.carbs_g}g C · {idea.fat_g}g F
                      </p>

                      {idea.ingredients.length > 0 && (
                        <details className="text-body-sm text-on-surface-variant">
                          <summary className="cursor-pointer font-medium text-on-surface hover:text-primary">
                            Ingredients ({idea.ingredients.length})
                          </summary>
                          <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                            {idea.ingredients.map((ing) => (
                              <li key={ing}>{ing}</li>
                            ))}
                          </ul>
                        </details>
                      )}

                      <button
                        type="button"
                        disabled={logMealMutation.isPending}
                        onClick={() =>
                          logMealMutation.mutate({
                            name: idea.title,
                            meal_type: targetIdeaMeal,
                            calories: idea.calories,
                            protein_g: idea.protein_g,
                            carbs_g: idea.carbs_g,
                            fat_g: idea.fat_g,
                          })
                        }
                        className="w-full py-2 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-semibold text-label-md transition-colors"
                      >
                        Log as {targetIdeaMeal}
                      </button>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Daily Targets 2x2 Card */}
          <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-on-surface">Daily Targets</h2>
              <button
                type="button"
                onClick={() => setGoalsModalOpen(true)}
                className="text-label-lg text-primary hover:underline font-medium"
              >
                Edit targets
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <TargetTile label="Calories" value={`${goal.target_calories} kcal`} />
              <TargetTile label="Protein" value={`${goal.target_protein_g} g`} />
              <TargetTile label="Carbs" value={`${goal.target_carbs_g} g`} />
              <TargetTile label="Fat" value={`${goal.target_fat_g} g`} />
            </div>
            <p className="text-body-sm text-on-surface-variant border-t border-outline-variant/20 pt-2.5 capitalize">
              Dietary preference: <strong className="text-on-surface">{String(goal.dietary_preference).replace(/_/g, ' ')}</strong>
            </p>
          </section>
        </div>
      </div>

      {/* Modal 1: Log a meal */}
      {mealModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMealModalOpen(false)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Log a meal"
            className="w-full max-w-md rounded-2xl bg-surface-container-low border border-outline-variant/40 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3">
              <h2 className="font-headline text-headline-md text-on-surface">Log a meal</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setMealModalOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">close</span>
              </button>
            </div>

            <form onSubmit={handleMealSubmit} className="space-y-4">
              <div>
                <label htmlFor="meal-name" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                  Meal name
                </label>
                <input
                  id="meal-name"
                  type="text"
                  required
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  placeholder="e.g. Chicken and rice bowl"
                  className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="meal-slot" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                  Meal slot
                </label>
                <select
                  id="meal-slot"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealSlot)}
                  className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3.5 py-2.5 text-sm"
                >
                  {SLOTS.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="meal-calories" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Calories (kcal)
                  </label>
                  <input
                    id="meal-calories"
                    type="number"
                    required
                    min={1}
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="520"
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="meal-protein" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Protein (g)
                  </label>
                  <input
                    id="meal-protein"
                    type="number"
                    min={0}
                    step="0.1"
                    value={proteinG}
                    onChange={(e) => setProteinG(e.target.value)}
                    placeholder="40"
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="meal-carbs" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Carbohydrates (g)
                  </label>
                  <input
                    id="meal-carbs"
                    type="number"
                    min={0}
                    step="0.1"
                    value={carbsG}
                    onChange={(e) => setCarbsG(e.target.value)}
                    placeholder="45"
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="meal-fat" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Fat (g)
                  </label>
                  <input
                    id="meal-fat"
                    type="number"
                    min={0}
                    step="0.1"
                    value={fatG}
                    onChange={(e) => setFatG(e.target.value)}
                    placeholder="18"
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setMealModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-label-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={logMealMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-primary text-on-primary font-semibold text-label-lg hover:brightness-110 disabled:opacity-60"
                >
                  {logMealMutation.isPending ? 'Saving…' : 'Save meal'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Modal 2: Open Food Facts Barcode Lookup */}
      {barcodeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setBarcodeModalOpen(false)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Look up packaged food"
            className="w-full max-w-md rounded-2xl bg-surface-container-low border border-outline-variant/40 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3">
              <h2 className="font-headline text-headline-md text-on-surface">
                Look up packaged food
              </h2>
              <button
                type="button"
                aria-label="Close barcode modal"
                onClick={() => setBarcodeModalOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">close</span>
              </button>
            </div>

            <form onSubmit={lookupBarcode} className="space-y-3">
              <div>
                <label htmlFor="barcode-value" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                  Barcode number (EAN / UPC)
                </label>
                <div className="flex gap-2">
                  <input
                    id="barcode-value"
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="e.g. 737628064502"
                    className="nutrition-input flex-1 rounded-xl border border-outline-variant/50 px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={barcodeLoading}
                    className="px-4 py-2 rounded-xl bg-primary text-on-primary font-semibold text-label-lg"
                  >
                    {barcodeLoading ? 'Searching…' : 'Lookup'}
                  </button>
                </div>
              </div>
            </form>

            {barcodeError && (
              <p role="alert" className="rounded-xl bg-error-container p-3 text-xs text-on-error-container">
                {barcodeError}
              </p>
            )}

            {barcodeResult && (
              <div className="rounded-xl bg-surface-container border border-outline-variant/30 p-4 space-y-3">
                <p className="text-title-md text-on-surface">{barcodeResult.name}</p>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  Per 100g: {Math.round(barcodeResult.calPer100)} kcal · {Math.round(barcodeResult.pPer100)}g P ·{' '}
                  {Math.round(barcodeResult.cPer100)}g C · {Math.round(barcodeResult.fPer100)}g F
                </p>
                <div>
                  <label htmlFor="serving-g" className="block text-label-sm text-on-surface-variant mb-1">
                    Serving weight (g)
                  </label>
                  <input
                    id="serving-g"
                    type="number"
                    min={1}
                    value={barcodeServingG}
                    onChange={(e) => setBarcodeServingG(e.target.value)}
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={applyBarcodeToMealModal}
                  className="w-full py-2.5 rounded-xl bg-secondary text-on-secondary font-semibold text-label-lg"
                >
                  Use nutrients in meal log
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal 3: Edit Daily Macro Targets */}
      {goalsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setGoalsModalOpen(false)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Edit daily nutrition goals"
            className="w-full max-w-md rounded-2xl bg-surface-container-low border border-outline-variant/40 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3">
              <h2 className="font-headline text-headline-md text-on-surface">Edit Daily Targets</h2>
              <button
                type="button"
                aria-label="Close goals modal"
                onClick={() => setGoalsModalOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">close</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                updateGoalsMutation.mutate()
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-cal" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Calories (kcal)
                  </label>
                  <input
                    id="goal-cal"
                    type="number"
                    value={goalCals}
                    onChange={(e) => setGoalCals(e.target.value)}
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="goal-protein" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Protein (g)
                  </label>
                  <input
                    id="goal-protein"
                    type="number"
                    value={goalProtein}
                    onChange={(e) => setGoalProtein(e.target.value)}
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="goal-carbs" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Carbs (g)
                  </label>
                  <input
                    id="goal-carbs"
                    type="number"
                    value={goalCarbs}
                    onChange={(e) => setGoalCarbs(e.target.value)}
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="goal-fat" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                    Fat (g)
                  </label>
                  <input
                    id="goal-fat"
                    type="number"
                    value={goalFat}
                    onChange={(e) => setGoalFat(e.target.value)}
                    className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="goal-diet" className="block text-label-sm uppercase text-on-surface-variant mb-1">
                  Dietary preference
                </label>
                <select
                  id="goal-diet"
                  value={dietPref}
                  onChange={(e) => setDietPref(e.target.value)}
                  className="nutrition-input w-full rounded-xl border border-outline-variant/50 px-3 py-2 text-sm"
                >
                  <option value="balanced">Balanced</option>
                  <option value="high_protein">High Protein</option>
                  <option value="low_carb">Low Carb</option>
                  <option value="vegetarian">Vegetarian</option>
                  <option value="vegan">Vegan</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-label-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateGoalsMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-primary text-on-primary font-semibold text-label-lg"
                >
                  {updateGoalsMutation.isPending ? 'Saving…' : 'Save targets'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

function MacroKpi({
  label,
  consumed,
  target,
  unit,
  barClass,
  badgeClass,
}: {
  label: string
  consumed: number
  target: number
  unit: string
  barClass: string
  badgeClass: string
}) {
  const safeTarget = Math.max(1, target)
  const pct = Math.min(100, Math.round((consumed / safeTarget) * 100))
  const remaining = Math.max(0, safeTarget - consumed)

  return (
    <article className="rounded-2xl bg-surface-container-low border border-outline-variant/25 p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-medium">
          {label}
        </span>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${badgeClass}`}>
          {pct}%
        </span>
      </div>

      <p className="font-display text-headline-lg text-on-surface tabular-nums">
        {consumed.toLocaleString()}
        <span className="text-body-sm font-normal text-on-surface-variant ml-1">
          / {safeTarget.toLocaleString()} {unit}
        </span>
      </p>

      <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
        <div className={`h-full rounded-full transition-all ${barClass}`} style={{ width: `${pct}%` }} />
      </div>

      <p className="text-body-sm text-on-surface-variant tabular-nums">
        {remaining.toLocaleString()} {unit} remaining
      </p>
    </article>
  )
}

function TargetTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-container border border-outline-variant/20 p-3">
      <p className="text-label-sm text-on-surface-variant uppercase">{label}</p>
      <p className="text-title-md text-on-surface mt-0.5">{value}</p>
    </div>
  )
}
