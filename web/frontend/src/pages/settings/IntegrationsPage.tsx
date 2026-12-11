import { refreshWorkoutProgress } from '@/lib/refreshWorkoutProgress'
import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'
import { Link2, Unplug, RefreshCw } from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

interface HevyStatusConnected {
  connected: true
  hevy_username: string | null
  hevy_user_id?: string
  profile_pic_url?: string | null
  connected_at?: string | null
  scopes?: string[]
  token_expires_at: string | null
}

interface HevyStatusDisconnected {
  connected: false
  hevy_username: null
  token_expires_at: null
}

type HevyStatus = HevyStatusConnected | HevyStatusDisconnected

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatConnectedAt(raw: string | null | undefined): string {
  if (!raw) return ''
  try {
    return new Date(raw).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return raw
  }
}

function getInitials(username: string | null | undefined): string {
  if (!username) return 'H'
  return username.slice(0, 2).toUpperCase()
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function IntegrationsPage() {
  const qc = useQueryClient()
  const [connecting, setConnecting] = useState(false)
  const [disconnectError, setDisconnectError] = useState<string | null>(null)

  // ── Query-param toasts on OAuth redirect return ───────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const hevyParam = params.get('hevy')
    const reason = params.get('reason')

    if (hevyParam === 'connected') {
      toast.success('Hevy connected successfully!')
    } else if (hevyParam === 'error') {
      const msg = reason ? decodeURIComponent(reason) : 'Unknown error connecting to Hevy.'
      toast.error(msg)
    }

    if (hevyParam) {
      const clean = new URL(window.location.href)
      clean.searchParams.delete('hevy')
      clean.searchParams.delete('reason')
      window.history.replaceState({}, '', clean.pathname + (clean.search || ''))
    }
  }, [])

  // ── Hevy status query ─────────────────────────────────────────────────────
  const {
    data: status,
    isLoading: statusLoading,
    isError: statusError,
    refetch: refetchStatus,
  } = useQuery<HevyStatus>({
    queryKey: ['hevy-status'],
    queryFn: () =>
      api.get('/integrations/hevy/status').then((r) => r.data).catch(() => ({ connected: false } as HevyStatusDisconnected)),
    refetchOnWindowFocus: false,
  })

  // ── Disconnect mutation ───────────────────────────────────────────────────
  const disconnectMutation = useMutation({
    mutationFn: () => api.post('/integrations/hevy/disconnect'),
    onSuccess: () => {
      setDisconnectError(null)
      qc.invalidateQueries({ queryKey: ['hevy-status'] })
    },
    onError: (err) => {
      setDisconnectError(getErrorMessage(err))
    },
  })

  // ── Sync mutation ────────────────────────────────────────────────────────
  const syncMutation = useMutation({
    mutationFn: () => api.post('/integrations/hevy/sync').then((r) => r.data as { imported: number; skipped: number; errors: number; message: string }),
    onSuccess: (data) => {
      toast.success(data.message)
      qc.invalidateQueries({ queryKey: ['hevy-status'] })
      refreshWorkoutProgress(qc)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  // ── Connect handler ───────────────────────────────────────────────────────
  const handleConnect = async () => {
    setConnecting(true)
    try {
      const r = await api.get('/integrations/hevy/connect')
      window.location.href = r.data.authorization_url
    } catch (err) {
      toast.error(getErrorMessage(err))
      setConnecting(false)
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto space-y-6 text-[#171717]">
      {/* Page Header */}
      <div className="border-b border-[#DED9D0] pb-4">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171717]">Integrations</h1>
        <p className="text-sm text-[#68645F] mt-1">Connect third-party fitness apps</p>
      </div>

      {/* Hevy Card */}
      <section className="card p-6 space-y-4" aria-labelledby="hevy-heading">
        <h2 id="hevy-heading" className="font-display text-xl font-semibold text-[#171717]">Hevy</h2>

        {statusLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : statusError ? (
          // Error state
          <div className="space-y-3">
            <p className="text-sm text-[#A63A32]" role="alert">
              Could not load integration status.
            </p>
            <button
              type="button"
              onClick={() => refetchStatus()}
              className="flex items-center gap-2 text-sm px-4 py-2 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] text-[#171717]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : status?.connected ? (
          // ── Connected state ───────────────────────────────────────────────
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {/* Avatar */}
              {status.profile_pic_url ? (
                <img
                  src={status.profile_pic_url}
                  alt={`${status.hevy_username ?? 'Hevy'} profile`}
                  className="w-12 h-12 rounded-full object-cover border border-[#DED9D0]"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-12 h-12 rounded-full bg-[#191919] border border-[#191919] flex items-center justify-center text-[#F8F6F0] font-display font-semibold text-lg select-none"
                >
                  {getInitials(status.hevy_username)}
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[#171717] truncate">
                  {status.hevy_username ?? 'Hevy user'}
                </p>
                {status.connected_at && (
                  <p className="font-mono text-xs text-[#68645F] mt-0.5">
                    Connected since {formatConnectedAt(status.connected_at)}
                  </p>
                )}
              </div>
            </div>

            {/* Scope chips */}
            {status.scopes && status.scopes.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="Granted permissions">
                {status.scopes.map((scope) => (
                  <span
                    key={scope}
                    className="px-2.5 py-0.5 rounded-[4px] font-mono text-xs font-medium bg-[#F8F6F0] text-[#68645F] border border-[#DED9D0]"
                  >
                    {scope}
                  </span>
                ))}
              </div>
            )}

            {/* Disconnect error */}
            {disconnectError && (
              <p role="alert" className="text-xs text-[#A63A32]">
                {disconnectError}
              </p>
            )}

            {/* Sync button */}
            <button
              type="button"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="flex items-center gap-2 text-sm px-4 py-2 rounded-[2px] bg-[#191919] text-[#F8F6F0] font-medium hover:bg-[#D97850] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {syncMutation.isPending ? (
                <>
                  <LoadingSpinner size="sm" />
                  Syncing…
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 text-[#D97850]" aria-hidden="true" />
                  Sync workouts
                </>
              )}
            </button>
            {syncMutation.data && (
              <p className="text-xs text-[#68645F]">
                Last sync: {syncMutation.data.message}
              </p>
            )}

            {/* Disconnect button */}
            <button
              type="button"
              onClick={() => disconnectMutation.mutate()}
              disabled={disconnectMutation.isPending}
              className="flex items-center gap-2 text-sm px-4 py-2 rounded-[2px] bg-[#F6E2DF] text-[#7A231D] border border-[#A63A32]/35 hover:bg-[#A63A32] hover:text-[#F8F6F0] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {disconnectMutation.isPending ? (
                <>
                  <LoadingSpinner size="sm" />
                  Disconnecting…
                </>
              ) : (
                <>
                  <Unplug className="w-4 h-4" aria-hidden="true" />
                  Disconnect
                </>
              )}
            </button>
          </div>
        ) : (
          // ── Not connected state ───────────────────────────────────────────
          <div className="space-y-4">
            <p className="text-sm text-[#68645F]">
              Import your Hevy workouts into FitGenius
            </p>

            <button
              type="button"
              onClick={handleConnect}
              disabled={connecting}
              className="flex items-center gap-2 text-sm px-4 py-2.5 rounded-[2px] bg-[#191919] text-[#F8F6F0] font-medium hover:bg-[#D97850] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {connecting ? (
                <>
                  <LoadingSpinner size="sm" />
                  Connecting…
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 text-[#D97850]" aria-hidden="true" />
                  Connect Hevy
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Privacy note */}
      <p className="text-xs text-[#68645F] leading-relaxed px-1">
        FitGenius only reads your Hevy workout data. We never modify or delete your Hevy workouts.
      </p>
    </div>
  )
}
