import type { QueryClient } from '@tanstack/react-query'

export function refreshWorkoutProgress(client: QueryClient) {
  for (const key of [
    'progress-summary',
    'progress-history',
    'progress-calendar',
    'progress-records',
    'workout-history',
    'dashboard-weekly-history',
    'gamification-summary',
    'recommendation-latest',
  ]) {
    void client.invalidateQueries({ queryKey: [key] })
  }
}
