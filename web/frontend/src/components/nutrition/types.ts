import type { FoodDetail } from './FoodPicker'

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export type NutritionGoalType =
  | 'lean_bulk'
  | 'fat_loss'
  | 'maintenance'
  | 'performance'
  | 'recomp'

export interface MealLog {
  food_id?: string | null
  original_amount?: number | null
  original_unit?: string | null
  food_snapshot?: FoodDetail | null
  id: string
  user_id?: string
  log_date: string
  meal_type: MealSlot
  name: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  created_at?: string
}

export interface NutritionGoal {
  id?: string
  user_id?: string
  target_calories: number
  target_protein_g: number
  target_carbs_g: number
  target_fat_g: number
  target_water_ml: number
  goal_type: NutritionGoalType
  dietary_preference: string
}

export interface NutritionHistoryPoint {
  date: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  water_ml: number
  meal_count: number
}

export interface NutritionHistoryResponse {
  days: number
  end_date: string
  target_calories: number
  points: NutritionHistoryPoint[]
}

export interface MealIdea {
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

export const MEAL_SLOTS: { key: MealSlot; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'wb_twilight' },
  { key: 'lunch', label: 'Lunch', icon: 'lunch_dining' },
  { key: 'dinner', label: 'Dinner', icon: 'dinner_dining' },
  { key: 'snack', label: 'Snack', icon: 'bakery_dining' },
]

export const GOAL_TYPE_OPTIONS: { value: NutritionGoalType; label: string }[] = [
  { value: 'lean_bulk', label: 'Lean Bulk' },
  { value: 'fat_loss', label: 'Fat Loss' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'performance', label: 'Performance' },
  { value: 'recomp', label: 'Body Recomp' },
]

export const DIET_PREFERENCE_OPTIONS: { value: string; label: string }[] = [
  { value: 'anything', label: 'Balanced / Anything' },
  { value: 'high_protein', label: 'High Protein' },
  { value: 'keto', label: 'Keto' },
  { value: 'paleo', label: 'Paleo' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
]

export function formatGoalLabel(goalType?: string | null): string {
  return (
    GOAL_TYPE_OPTIONS.find((item) => item.value === goalType)?.label ?? 'Maintenance'
  )
}

export function formatMealSlotLabel(slot: string): string {
  return MEAL_SLOTS.find((item) => item.key === slot)?.label ?? 'Snack'
}

export function formatMealTime(iso?: string): string {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ''
  return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
