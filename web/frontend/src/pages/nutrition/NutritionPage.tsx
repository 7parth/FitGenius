import { Link } from 'react-router-dom'
import { CatalogMealForm } from '@/components/nutrition/CatalogMealForm'
import RubberSegment from '@/components/ui/RubberSegment'
import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, QrCode, Sparkles, Utensils } from 'lucide-react'
import { getErrorMessage, nutritionApi } from '@/lib/api'
import { getLocalIsoDate, shiftLocalIsoDate } from '@/lib/utils'
import { toast } from '@/components/ui/Toast'
import { TodayCaloriesCard } from '@/components/nutrition/TodayCaloriesCard'
import { MacrosBreakdownCard } from '@/components/nutrition/MacrosBreakdownCard'
import { NutritionGoalCard } from '@/components/nutrition/NutritionGoalCard'
import { CalorieTrendCard } from '@/components/nutrition/CalorieTrendCard'
import { MealLogCard } from '@/components/nutrition/MealLogCard'
import { MacroProgressCard } from '@/components/nutrition/MacroProgressCard'
import { NutritionInsightsCard } from '@/components/nutrition/NutritionInsightsCard'
import { DailyNutrientIntakeCard } from '@/components/nutrition/DailyNutrientIntakeCard'
import { MealTimelineModal } from '@/components/nutrition/MealTimelineModal'
import {
  NutritionDetailsModal,
  type IdeaFilter,
} from '@/components/nutrition/NutritionDetailsModal'
import {
  DIET_PREFERENCE_OPTIONS,
  GOAL_TYPE_OPTIONS,
  MEAL_SLOTS,
  type MealIdea,
  type MealLog,
  type MealSlot,
  type NutritionGoal,
  type NutritionGoalType,
} from '@/components/nutrition/types'

export default function NutritionPage() {
  const qc = useQueryClient()
  const [selectedDate, setSelectedDate] = useState(() => getLocalIsoDate())

  // Modal visibility state
  const [mealMode, setMealMode] = useState<'catalog' | 'manual'>('catalog')
  const [mealModalOpen, setMealModalOpen] = useState(false)
  const [editingMeal, setEditingMeal] = useState<MealLog | null>(null)
  const [goalsModalOpen, setGoalsModalOpen] = useState(false)
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false)
  const [timelineModalOpen, setTimelineModalOpen] = useState(false)
  const [detailsModalOpen, setDetailsModalOpen] = useState(false)

  // Meal log / edit form state
  const [mealName, setMealName] = useState('')
  const [mealType, setMealType] = useState<MealSlot>('breakfast')
  const [calories, setCalories] = useState('')
  const [proteinG, setProteinG] = useState('')
  const [carbsG, setCarbsG] = useState('')
  const [fatG, setFatG] = useState('')

  // Goals form state
  const [goalType, setGoalType] = useState<NutritionGoalType>('maintenance')
  const [goalCals, setGoalCals] = useState('2200')
  const [goalProtein, setGoalProtein] = useState('150')
  const [goalCarbs, setGoalCarbs] = useState('220')
  const [goalFat, setGoalFat] = useState('70')
  const [goalWaterMl, setGoalWaterMl] = useState('3000')
  const [dietPref, setDietPref] = useState('anything')

  // AI Recipe ideas state
  const [ideaFilter, setIdeaFilter] = useState<IdeaFilter>('All')
  const [targetIdeaMeal, setTargetIdeaMeal] = useState<MealSlot>('lunch')
  const [ideaCravings, setIdeaCravings] = useState('')
  const [ideas, setIdeas] = useState<MealIdea[]>([])
  const [ideasRationale, setIdeasRationale] = useState('')
  const [ideasEngine, setIdeasEngine] = useState<string | undefined>(undefined)
  const [ideasModel, setIdeasModel] = useState<string | null | undefined>(undefined)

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
      setGoalType((g.goal_type as NutritionGoalType) ?? 'maintenance')
      setGoalCals(String(g.target_calories ?? 2200))
      setGoalProtein(String(g.target_protein_g ?? 150))
      setGoalCarbs(String(g.target_carbs_g ?? 220))
      setGoalFat(String(g.target_fat_g ?? 70))
      setGoalWaterMl(String(g.target_water_ml ?? 3000))
      setDietPref(g.dietary_preference ?? 'anything')
    }
  }, [summaryQuery.data?.goal])

  useEffect(() => {
    const anyModal =
      mealModalOpen ||
      goalsModalOpen ||
      barcodeModalOpen ||
      timelineModalOpen ||
      detailsModalOpen
    if (!anyModal) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMealModalOpen(false)
        setEditingMeal(null)
        setGoalsModalOpen(false)
        setBarcodeModalOpen(false)
        setTimelineModalOpen(false)
        setDetailsModalOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [
    mealModalOpen,
    goalsModalOpen,
    barcodeModalOpen,
    timelineModalOpen,
    detailsModalOpen,
  ])

  const resetMealForm = (defaultSlot: MealSlot = 'breakfast') => {
    setEditingMeal(null)
    setMealName('')
    setMealType(defaultSlot)
    setCalories('')
    setProteinG('')
    setCarbsG('')
    setFatG('')
  }

  const openCreateMealModal = (slot: MealSlot = 'breakfast') => {
    setMealMode('catalog')
    resetMealForm(slot)
    setMealModalOpen(true)
  }

  const openEditMealModal = (meal: MealLog) => {
    setMealMode(meal.food_id ? 'catalog' : 'manual')
    setEditingMeal(meal)
    setMealName(meal.name)
    setMealType(meal.meal_type)
    setCalories(String(meal.calories))
    setProteinG(String(meal.protein_g))
    setCarbsG(String(meal.carbs_g))
    setFatG(String(meal.fat_g))
    setMealModalOpen(true)
  }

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
      qc.invalidateQueries({ queryKey: ['nutrition-history'] })
      setMealModalOpen(false)
      resetMealForm()
      toast.success('Meal logged.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const updateMealMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: {
        name: string
        meal_type: MealSlot
        calories: number
        protein_g: number
        carbs_g: number
        fat_g: number
      }
    }) => nutritionApi.updateLog(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-today'] })
      qc.invalidateQueries({ queryKey: ['nutrition-history'] })
      setMealModalOpen(false)
      resetMealForm()
      toast.success('Meal updated.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMealMutation = useMutation({
    mutationFn: (id: string) => nutritionApi.deleteLog(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-today'] })
      qc.invalidateQueries({ queryKey: ['nutrition-history'] })
      qc.invalidateQueries({ queryKey: ['nutrition-recent-meals'] })
      qc.invalidateQueries({ queryKey: ['food-search'] })
      toast.success('Meal removed.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const updateGoalsMutation = useMutation({
    mutationFn: () =>
      nutritionApi.updateGoals({
        goal_type: goalType,
        target_calories: Number(goalCals) || 2200,
        target_protein_g: Number(goalProtein) || 150,
        target_carbs_g: Number(goalCarbs) || 220,
        target_fat_g: Number(goalFat) || 70,
        target_water_ml: Math.max(500, Math.round(Number(goalWaterMl) || 3000)),
        dietary_preference: dietPref,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-today'] })
      qc.invalidateQueries({ queryKey: ['nutrition-history'] })
      setGoalsModalOpen(false)
      toast.success('Nutrition goals updated.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const waterMutation = useMutation({
    mutationFn: ({ deltaMl, currentMl }: { deltaMl: number; currentMl: number }) => {
      if (deltaMl > 0) {
        return nutritionApi.logWater(deltaMl, selectedDate)
      }
      const nextTotal = Math.max(0, currentMl + deltaMl)
      return nutritionApi.setDailyWater(nextTotal, selectedDate)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-today'] })
      qc.invalidateQueries({ queryKey: ['nutrition-history'] })
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const ideasMutation = useMutation({
    mutationFn: () => {
      const rem = Math.round((summaryQuery.data?.goal?.target_calories ?? 2200) - (summaryQuery.data?.total_calories ?? 0))
      const dynamicCap = Math.min(1200, Math.max(350, rem > 150 ? rem : 700))
      return nutritionApi.getAiRecommendations(targetIdeaMeal, dynamicCap, {
        target_date: selectedDate,
        cravings: ideaCravings,
      })
    },
    onSuccess: (res) => {
      setIdeas(res.recommendations ?? [])
      setIdeasRationale(res.rationale ?? '')
      setIdeasEngine(res.engine)
      setIdeasModel(res.model)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const handleMealSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!mealName.trim() || !calories) return
    const payload = {
      name: mealName.trim(),
      meal_type: mealType,
      calories: Number(calories),
      protein_g: Math.max(0, Number(proteinG) || 0),
      carbs_g: Math.max(0, Number(carbsG) || 0),
      fat_g: Math.max(0, Number(fatG) || 0),
    }
    if (editingMeal) {
      updateMealMutation.mutate({ id: editingMeal.id, payload })
    } else {
      logMealMutation.mutate(payload)
    }
  }

  const lookupBarcode = async (e: FormEvent) => {
    e.preventDefault()
    const clean = barcodeInput.trim()
    if (!clean) return
    setBarcodeLoading(true)
    setBarcodeError('')
    setBarcodeResult(null)
    try {
      const resp = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`,
      )
      const json = await resp.json()
      if (json.status !== 1 || !json.product) {
        setBarcodeError(
          'Product not found in Open Food Facts. You can enter macros manually.',
        )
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
    setEditingMeal(null)
    setMealMode('manual')
    setMealName(barcodeResult.name)
    setCalories(String(Math.max(1, Math.round(barcodeResult.calPer100 * factor))))
    setProteinG(String(Math.round(barcodeResult.pPer100 * factor)))
    setCarbsG(String(Math.round(barcodeResult.cPer100 * factor)))
    setFatG(String(Math.round(barcodeResult.fPer100 * factor)))
    setBarcodeModalOpen(false)
    setMealModalOpen(true)
  }

  const summary = summaryQuery.data
  const logs: MealLog[] = Array.isArray(summary?.logs) ? summary.logs : []
  const goal: NutritionGoal = {
    target_calories: summary?.goal?.target_calories ?? 2200,
    target_protein_g: summary?.goal?.target_protein_g ?? 150,
    target_carbs_g: summary?.goal?.target_carbs_g ?? 220,
    target_fat_g: summary?.goal?.target_fat_g ?? 70,
    target_water_ml: summary?.goal?.target_water_ml ?? 3000,
    goal_type: (summary?.goal?.goal_type as NutritionGoalType) ?? 'maintenance',
    dietary_preference: summary?.goal?.dietary_preference ?? 'anything',
  }

  const totalCalories = Math.round(summary?.total_calories ?? 0)
  const totalProtein = Math.round(summary?.total_protein_g ?? 0)
  const totalCarbs = Math.round(summary?.total_carbs_g ?? 0)
  const totalFat = Math.round(summary?.total_fat_g ?? 0)
  const totalWaterMl = Math.round(summary?.total_water_ml ?? 0)

  const mealFormSaving = logMealMutation.isPending || updateMealMutation.isPending

  return (
    <div className="space-y-5 pb-8 text-[#171717]">
      {/* Page Header + Date Controls & Actions */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#DED9D0] pb-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <span className="w-11 h-11 rounded-[6px] bg-[#EBE6DC] border border-[#DED9D0] text-[#BE603D] flex items-center justify-center shrink-0">
            <Utensils className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#171717] leading-tight">
              Nutrition &amp; Macros
            </h1>
            <p className="text-sm text-[#68645F] mt-0.5">
              <Link to="/nutrition/sources" className="text-[#BE603D] font-medium editorial-underline-link">Food data sources</Link>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Stepper */}
          <div className="inline-flex items-center rounded-[4px] bg-[#F1EEE6] border border-[#DED9D0] px-1 py-1">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftLocalIsoDate(d, -1))}
              aria-label="Previous day"
              className="p-1.5 rounded-[2px] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label="Selected nutrition date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="bg-transparent px-2 font-mono text-xs font-medium text-[#171717] focus:outline-none [color-scheme:light]"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftLocalIsoDate(d, 1))}
              aria-label="Next day"
              className="p-1.5 rounded-[2px] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC] transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBarcodeModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] text-[#171717] text-xs font-medium transition-colors"
          >
            <QrCode className="w-3.5 h-3.5 text-[#2F5D4A]" aria-hidden="true" />
            <span>Scan barcode</span>
          </button>

          <button
            type="button"
            onClick={() => setDetailsModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] text-[#171717] text-xs font-medium transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#BE603D]" aria-hidden="true" />
            <span>AI Ideas</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateMealModal('breakfast')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#191919] hover:bg-[#D97850] text-[#F8F6F0] text-xs font-medium transition-colors"
          >
            + Log meal
          </button>
        </div>
      </header>

      {summaryQuery.isError && (
        <div
          role="alert"
          className="rounded-[6px] bg-[#F6E2DF] border border-[#A63A32]/30 px-4 py-3 text-sm text-[#7A231D] flex items-center justify-between gap-3"
        >
          <span>Could not load nutrition summary: {getErrorMessage(summaryQuery.error)}</span>
          <button
            type="button"
            onClick={() => summaryQuery.refetch()}
            className="px-3 py-1 rounded-[2px] bg-[#A63A32] hover:bg-[#7A231D] text-xs font-medium text-[#F8F6F0]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Row 1: Today's Calories + Macros Breakdown + Nutrition Goal */}
      <section
        aria-label="Macro summary"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5"
      >
        <div className="xl:col-span-4">
          <TodayCaloriesCard
            consumedCalories={totalCalories}
            targetCalories={goal.target_calories}
            proteinG={totalProtein}
            carbsG={totalCarbs}
            fatG={totalFat}
            mealCount={logs.length}
          />
        </div>

        <div className="xl:col-span-4">
          <MacrosBreakdownCard
            proteinG={totalProtein}
            carbsG={totalCarbs}
            fatG={totalFat}
            targetProteinG={goal.target_protein_g}
            targetCarbsG={goal.target_carbs_g}
            targetFatG={goal.target_fat_g}
          />
        </div>

        <div className="md:col-span-2 xl:col-span-4">
          <NutritionGoalCard
            goalType={goal.goal_type}
            targetCalories={goal.target_calories}
            dietaryPreference={goal.dietary_preference}
            onEditGoal={() => setGoalsModalOpen(true)}
          />
        </div>
      </section>

      {/* Row 2: Calorie Trend + Meal Log */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 flex flex-col">
          <CalorieTrendCard
            selectedDate={selectedDate}
            targetCalories={goal.target_calories}
          />
        </div>

        <div className="xl:col-span-5 flex flex-col">
          <MealLogCard
            logs={logs}
            isLoading={summaryQuery.isLoading}
            isDeleting={deleteMealMutation.isPending}
            onEditMeal={openEditMealModal}
            onDeleteMeal={(id) => deleteMealMutation.mutate(id)}
            onViewAll={() => setTimelineModalOpen(true)}
          />
        </div>
      </section>

      {/* Row 3: Macro Progress + Nutrition Insights + Daily Nutrient Intake */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-4 flex flex-col">
          <MacroProgressCard
            proteinG={totalProtein}
            carbsG={totalCarbs}
            fatG={totalFat}
            targetProteinG={goal.target_protein_g}
            targetCarbsG={goal.target_carbs_g}
            targetFatG={goal.target_fat_g}
          />
        </div>

        <div className="xl:col-span-4 flex flex-col">
          <NutritionInsightsCard
            consumedCalories={totalCalories}
            targetCalories={goal.target_calories}
            proteinG={totalProtein}
            targetProteinG={goal.target_protein_g}
            waterMl={totalWaterMl}
            targetWaterMl={goal.target_water_ml}
            mealCount={logs.length}
            onViewDetails={() => setDetailsModalOpen(true)}
          />
        </div>

        <div className="md:col-span-2 xl:col-span-4 flex flex-col">
          <DailyNutrientIntakeCard
            proteinG={totalProtein}
            carbsG={totalCarbs}
            fatG={totalFat}
            waterMl={totalWaterMl}
            targetProteinG={goal.target_protein_g}
            targetCarbsG={goal.target_carbs_g}
            targetFatG={goal.target_fat_g}
            targetWaterMl={goal.target_water_ml}
            waterBusy={waterMutation.isPending}
            onAdjustWater={(deltaMl) =>
              waterMutation.mutate({ deltaMl, currentMl: totalWaterMl })
            }
          />
        </div>
      </section>

      {/* Modal 1: Log or Edit a Meal */}
      {mealModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#191919]/45 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setMealModalOpen(false)
              setEditingMeal(null)
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={editingMeal ? 'Edit meal' : 'Log a meal'}
            className="max-h-[90dvh] overflow-y-auto w-full max-w-md rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#DED9D0] pb-3">
              <h2 className="font-display text-2xl font-semibold text-[#171717]">
                {editingMeal ? 'Edit meal' : 'Log a meal'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => {
                  setMealModalOpen(false)
                  setEditingMeal(null)
                }}
                className="p-1.5 rounded-[4px] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC]"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {!editingMeal && (
              <RubberSegment
                items={[
                  { value: 'catalog', label: 'Food catalog' },
                  { value: 'manual', label: 'Manual entry' },
                ]}
                value={mealMode}
                onChange={(value) => setMealMode(value as 'catalog' | 'manual')}
                itemRole="button"
                aria-label="Meal entry method"
                size="sm"
                radius={4}
                trackColor="#F1EEE6"
                thumbColor="#191919"
                textColor="#68645F"
                activeTextColor="#F8F6F0"
              />
            )}
            {mealMode === 'catalog' ? <CatalogMealForm meal={editingMeal} date={selectedDate} initialSlot={mealType}
              onSaved={() => { setMealModalOpen(false); resetMealForm(); toast.success(editingMeal ? 'Meal updated.' : 'Meal logged.') }} /> :
            <form onSubmit={handleMealSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="meal-name"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                >
                  Meal name
                </label>
                <input
                  id="meal-name"
                  type="text"
                  required
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  placeholder="e.g. Chicken and rice bowl"
                  className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="meal-slot"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                >
                  Meal slot
                </label>
                <select
                  id="meal-slot"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealSlot)}
                  className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2.5 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                >
                  {MEAL_SLOTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="meal-calories"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
                    Calories (kcal)
                  </label>
                  <input
                    id="meal-calories"
                    type="number"
                    required
                    min={0}
                    step="any"
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="520"
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="meal-protein"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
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
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="meal-carbs"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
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
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="meal-fat"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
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
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMealModalOpen(false)
                    setEditingMeal(null)
                  }}
                  className="px-4 py-2 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] text-[#171717] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={mealFormSaving}
                  className="px-5 py-2 rounded-[2px] bg-[#191919] hover:bg-[#D97850] text-[#F8F6F0] font-medium text-xs disabled:opacity-60 transition-colors"
                >
                  {mealFormSaving
                    ? 'Saving…'
                    : editingMeal
                    ? 'Save changes'
                    : 'Save meal'}
                </button>
              </div>
            </form>}
          </section>
        </div>
      )}

      {/* Modal 2: Open Food Facts Barcode Lookup */}
      {barcodeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#191919]/45 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setBarcodeModalOpen(false)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Look up packaged food"
            className="w-full max-w-md rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#DED9D0] pb-3">
              <h2 className="font-display text-2xl font-semibold text-[#171717]">
                Look up packaged food
              </h2>
              <button
                type="button"
                aria-label="Close barcode modal"
                onClick={() => setBarcodeModalOpen(false)}
                className="p-1.5 rounded-[4px] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC]"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={lookupBarcode} className="space-y-3">
              <div>
                <label
                  htmlFor="barcode-value"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                >
                  Barcode number (EAN / UPC)
                </label>
                <div className="flex gap-2">
                  <input
                    id="barcode-value"
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="e.g. 737628064502"
                    className="flex-1 rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2 text-sm text-[#171717] placeholder:text-[#68645F] focus:border-[#D97850] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={barcodeLoading}
                    className="px-4 py-2 rounded-[2px] bg-[#191919] hover:bg-[#D97850] text-[#F8F6F0] font-medium text-xs transition-colors"
                  >
                    {barcodeLoading ? 'Searching…' : 'Lookup'}
                  </button>
                </div>
              </div>
            </form>

            {barcodeError && (
              <p
                role="alert"
                className="rounded-[4px] bg-[#F6E2DF] border border-[#A63A32]/30 p-3 text-xs text-[#7A231D]"
              >
                {barcodeError}
              </p>
            )}

            {barcodeResult && (
              <div className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-4 space-y-3">
                <p className="text-sm font-semibold text-[#171717]">{barcodeResult.name}</p>
                <p className="font-mono text-xs text-[#68645F] tabular-nums">
                  Per 100g: {Math.round(barcodeResult.calPer100)} kcal ·{' '}
                  {Math.round(barcodeResult.pPer100)}g P ·{' '}
                  {Math.round(barcodeResult.cPer100)}g C ·{' '}
                  {Math.round(barcodeResult.fPer100)}g F
                </p>
                <div>
                  <label
                    htmlFor="serving-g"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1"
                  >
                    Serving weight (g)
                  </label>
                  <input
                    id="serving-g"
                    type="number"
                    min={1}
                    value={barcodeServingG}
                    onChange={(e) => setBarcodeServingG(e.target.value)}
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={applyBarcodeToMealModal}
                  className="w-full py-2.5 rounded-[2px] bg-[#2F5D4A] hover:bg-[#234838] text-[#F8F6F0] font-medium text-xs transition-colors"
                >
                  Use nutrients in meal log
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal 3: Edit Nutrition Goal & Daily Targets */}
      {goalsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#191919]/45 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setGoalsModalOpen(false)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Edit daily nutrition goals"
            className="w-full max-w-md rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#DED9D0] pb-3">
              <h2 className="font-display text-2xl font-semibold text-[#171717]">
                Edit Nutrition Goal &amp; Targets
              </h2>
              <button
                type="button"
                aria-label="Close goals modal"
                onClick={() => setGoalsModalOpen(false)}
                className="p-1.5 rounded-[4px] text-[#68645F] hover:text-[#171717] hover:bg-[#EBE6DC]"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                updateGoalsMutation.mutate()
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="goal-type"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                >
                  Nutrition goal focus
                </label>
                <select
                  id="goal-type"
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value as NutritionGoalType)}
                  className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2.5 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                >
                  {GOAL_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="goal-cal"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
                    Calories (kcal)
                  </label>
                  <input
                    id="goal-cal"
                    type="number"
                    min={800}
                    max={10000}
                    value={goalCals}
                    onChange={(e) => setGoalCals(e.target.value)}
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="goal-protein"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
                    Protein (g)
                  </label>
                  <input
                    id="goal-protein"
                    type="number"
                    min={0}
                    max={500}
                    value={goalProtein}
                    onChange={(e) => setGoalProtein(e.target.value)}
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="goal-carbs"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
                    Carbs (g)
                  </label>
                  <input
                    id="goal-carbs"
                    type="number"
                    min={0}
                    max={1000}
                    value={goalCarbs}
                    onChange={(e) => setGoalCarbs(e.target.value)}
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="goal-fat"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
                    Fat (g)
                  </label>
                  <input
                    id="goal-fat"
                    type="number"
                    min={0}
                    max={300}
                    value={goalFat}
                    onChange={(e) => setGoalFat(e.target.value)}
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="goal-water"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
                    Water target (ml)
                  </label>
                  <input
                    id="goal-water"
                    type="number"
                    min={500}
                    max={10000}
                    step={250}
                    value={goalWaterMl}
                    onChange={(e) => setGoalWaterMl(e.target.value)}
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="goal-diet"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[#68645F] mb-1.5"
                  >
                    Dietary preference
                  </label>
                  <select
                    id="goal-diet"
                    value={dietPref}
                    onChange={(e) => setDietPref(e.target.value)}
                    className="w-full rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-2 text-sm text-[#171717] focus:border-[#D97850] focus:outline-none"
                  >
                    {DIET_PREFERENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalsModalOpen(false)}
                  className="px-4 py-2 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] text-[#171717] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateGoalsMutation.isPending}
                  className="px-5 py-2 rounded-[2px] bg-[#191919] hover:bg-[#D97850] text-[#F8F6F0] font-medium text-xs disabled:opacity-60 transition-colors"
                >
                  {updateGoalsMutation.isPending ? 'Saving…' : 'Save targets'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Modal 4: Full Daily Meal Timeline */}
      <MealTimelineModal
        open={timelineModalOpen}
        selectedDate={selectedDate}
        logs={logs}
        isDeleting={deleteMealMutation.isPending}
        onClose={() => setTimelineModalOpen(false)}
        onAddForSlot={(slot) => {
          setTimelineModalOpen(false)
          openCreateMealModal(slot)
        }}
        onEditMeal={(meal) => {
          setTimelineModalOpen(false)
          openEditMealModal(meal)
        }}
        onDeleteMeal={(id) => deleteMealMutation.mutate(id)}
      />

      {/* Modal 5: Detailed Nutrition Insights & AI Meal Ideas */}
      <NutritionDetailsModal
        open={detailsModalOpen}
        goal={goal}
        consumedCalories={totalCalories}
        proteinG={totalProtein}
        carbsG={totalCarbs}
        fatG={totalFat}
        waterMl={totalWaterMl}
        dietPref={dietPref}
        targetIdeaMeal={targetIdeaMeal}
        ideaCravings={ideaCravings}
        ideaFilter={ideaFilter}
        ideas={ideas}
        ideasRationale={ideasRationale}
        ideasEngine={ideasEngine}
        ideasModel={ideasModel}
        ideasLoading={ideasMutation.isPending}
        loggingMeal={logMealMutation.isPending}
        onClose={() => setDetailsModalOpen(false)}
        onChangeTargetIdeaMeal={setTargetIdeaMeal}
        onChangeIdeaCravings={setIdeaCravings}
        onChangeIdeaFilter={setIdeaFilter}
        onGenerateIdeas={() => ideasMutation.mutate()}
        onLogIdea={(idea) =>
          logMealMutation.mutate({
            name: idea.title,
            meal_type: targetIdeaMeal,
            calories: idea.calories,
            protein_g: idea.protein_g,
            carbs_g: idea.carbs_g,
            fat_g: idea.fat_g,
          })
        }
      />
    </div>
  )
}
