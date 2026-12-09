import { useEffect, useState } from 'react'
import { focusManager, type QueryClient } from '@tanstack/react-query'
import { getLocalIsoDate } from './utils'

export const LIVE_DASHBOARD_QUERY_OPTIONS = {
  staleTime: 0,
  refetchOnMount: 'always' as const,
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
}

let focusListenerConfigured = false

function ensureWindowFocusListener(): void {
  if (focusListenerConfigured) return
  focusListenerConfigured = true
  // TanStack Query v5 listens only to visibilitychange by default; also listen to
  // window focus so switching app windows on desktop refreshes active queries too.
  focusManager.setEventListener((handleFocus) => {
    if (typeof window === 'undefined' || !window.addEventListener) return undefined
    const listener = () => handleFocus()
    window.addEventListener('visibilitychange', listener, false)
    window.addEventListener('focus', listener, false)
    return () => {
      window.removeEventListener('visibilitychange', listener)
      window.removeEventListener('focus', listener)
    }
  })
}

/**
 * Tracks the user's current local calendar date (YYYY-MM-DD) and rolls over
 * automatically if midnight passes while the view stays open or regains focus.
 */
export function useLocalIsoDate(): string {
  const [isoDate, setIsoDate] = useState(() => getLocalIsoDate())

  useEffect(() => {
    const syncDate = () => {
      const next = getLocalIsoDate()
      setIsoDate((prev) => (prev === next ? prev : next))
    }
    window.addEventListener('focus', syncDate)
    const id = window.setInterval(syncDate, 30_000)
    return () => {
      window.removeEventListener('focus', syncDate)
      window.clearInterval(id)
    }
  }, [])

  return isoDate
}

/**
 * Applies live polling / focus-refresh defaults to dashboard child queries
 * outside render so the Activity Tracking chart stays as fresh as the top cards.
 */
export function useLiveDashboardDefaults(qc: QueryClient): void {
  useEffect(() => {
    ensureWindowFocusListener()
    qc.setQueryDefaults(['dashboard-weekly-history'], LIVE_DASHBOARD_QUERY_OPTIONS)
    void qc.invalidateQueries({ queryKey: ['dashboard-weekly-history'], refetchType: 'active' })
  }, [qc])
}
