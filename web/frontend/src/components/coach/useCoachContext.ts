import { useQuery } from '@tanstack/react-query'
import type { UserProfile } from '@/types'
import { api } from '@/lib/api'
import type { RecentWorkoutSummary } from '@/components/dashboard/ActivityNutritionColumn'

interface Engine {
  provider: string
  model: string
  active: boolean
  status: string
  description: string
}

interface Wearable {
  source: string
  recorded_at: string
  resting_heart_rate: number | null
  hrv_ms: number | null
  sleep_hours: number | null
  recovery_score: number | null
}

interface Recovery {
  fatigue_level: string
  recommendation_note: string
  fatigue_confidence: number
  disclaimer: string
  recorded_at: string | null
}

export function useCoachContext() {
  const engine = useQuery({
    queryKey: ['coach-engine'],
    queryFn: () => api.get<Engine>('/coach/engine').then((r) => r.data),
  })
  const profile = useQuery({
    queryKey: ['my-profile'],
    queryFn: () => api.get<UserProfile>('/profile/me').then((r) => r.data),
  })
  const wearable = useQuery({
    queryKey: ['wearable-data', 'dashboard'],
    queryFn: () =>
      api.get<Wearable[]>('/wearables/data', { params: { page: 1, page_size: 1 } }).then((r) => r.data),
    select: (rows) => rows[0] ?? null,
  })
  const recovery = useQuery({
    queryKey: ['wearable-fatigue', 'header'],
    queryFn: () => api.get<Recovery>('/wearables/fatigue').then((r) => r.data),
    staleTime: 60_000,
  })
  const training = useQuery({
    queryKey: ['workout-history', 'coach'],
    queryFn: () =>
      api
        .get<{ items: RecentWorkoutSummary[] }>('/workouts/history', { params: { page: 1, page_size: 3 } })
        .then((r) => r.data.items),
  })
  const queries = [engine, profile, wearable, recovery, training]
  return {
    engine,
    profile,
    wearable,
    recovery,
    training,
    refreshing: queries.some((q) => q.isFetching),
    refresh: () => Promise.all(queries.map((q) => q.refetch({ throwOnError: true }))),
  }
}

export type CoachContext = ReturnType<typeof useCoachContext>
