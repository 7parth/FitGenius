import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { refreshWorkoutProgress } from '../refreshWorkoutProgress'
import { getLocalIsoDate, shiftLocalIsoDate } from '../utils'

describe('local calendar date helpers', () => {
  it('formats YYYY-MM-DD in local time without shifting to UTC day', () => {
    // 00:30 local time is before midnight UTC in UTC+ timezones and must keep the local calendar date
    const earlyMorningLocal = new Date(2026, 11, 9, 0, 30, 0)
    expect(getLocalIsoDate(earlyMorningLocal)).toBe('2026-12-09')

    const lateNightLocal = new Date(2026, 11, 9, 23, 55, 0)
    expect(getLocalIsoDate(lateNightLocal)).toBe('2026-12-09')
  })

  it('shifts calendar dates accurately across month boundaries', () => {
    expect(shiftLocalIsoDate('2026-12-09', -1)).toBe('2026-12-08')
    expect(shiftLocalIsoDate('2026-12-09', 1)).toBe('2026-12-10')
    expect(shiftLocalIsoDate('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('refreshWorkoutProgress', () => {
  it('invalidates dashboard activity and gamification keys alongside workout history', () => {
    const qc = new QueryClient()
    const spy = vi.spyOn(qc, 'invalidateQueries')

    refreshWorkoutProgress(qc)

    const keys = spy.mock.calls.map((call) => call[0]?.queryKey?.[0])
    expect(keys).toEqual(
      expect.arrayContaining([
        'progress-summary',
        'workout-history',
        'dashboard-weekly-history',
        'gamification-summary',
        'recommendation-latest',
      ]),
    )
  })
})
