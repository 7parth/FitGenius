import type { PoseDebugInfo } from '@/lib/pose'

interface PoseDebugDrawerProps {
  open: boolean
  debugInfo: PoseDebugInfo | null
  side: 'left' | 'right' | null
}

export function PoseDebugDrawer({ open, debugInfo, side }: PoseDebugDrawerProps) {
  if (!open || !debugInfo) return null

  return (
    <section
      aria-label="Developer pose debug overlay"
      className="rounded-[6px] border border-[#DED9D0] bg-[#F8F6F0] p-4 font-mono text-xs text-[#171717] transition-all duration-200"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#DED9D0] pb-2">
        <span className="font-semibold uppercase tracking-wider text-[#BE603D]">
          Dev Debug Overlay
        </span>
        <span className="text-[#68645F] tabular-nums">
          Vis cutoff: {debugInfo.visibilityCutoff} &middot; Lost: {debugInfo.trackingLostMs}ms
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="text-[#68645F]">Angle (smooth / raw): </span>
          <strong className="tabular-nums text-[#171717]">
            {debugInfo.smoothedAngle ?? '—'}° / {debugInfo.rawAngle ?? '—'}°
          </strong>
        </div>
        <div>
          <span className="text-[#68645F]">Rep min / max: </span>
          <strong className="tabular-nums text-[#171717]">
            {debugInfo.minAngle ?? '—'}° / {debugInfo.maxAngle ?? '—'}°
          </strong>
        </div>
        <div>
          <span className="text-[#68645F]">Phase / side: </span>
          <strong className="text-[#2F4858]">
            {debugInfo.phase} ({side ?? '—'})
          </strong>
        </div>
        <div>
          <span className="text-[#68645F]">Session min / max: </span>
          <strong className="tabular-nums text-[#171717]">
            {debugInfo.sessionMinAngle ?? '—'}° / {debugInfo.sessionMaxAngle ?? '—'}°
          </strong>
        </div>
      </div>

      <div className="mt-2.5">
        <span className="text-[#68645F]">Last rejection reason: </span>
        <strong className={debugInfo.rejectionReason ? 'text-[#7A4F17]' : 'text-[#2F5D4A]'}>
          {debugInfo.rejectionReason ?? 'None'}
        </strong>
      </div>

      {Object.keys(debugInfo.landmarkVisibility).length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {Object.entries(debugInfo.landmarkVisibility).map(([name, vis]) => (
            <span
              key={name}
              className={`rounded-[4px] px-2 py-0.5 tabular-nums ${
                vis < debugInfo.visibilityCutoff
                  ? 'bg-[#F7ECD9] text-[#7A4F17] border border-[#B7792B]/40'
                  : 'bg-[#F1EEE6] text-[#68645F] border border-[#DED9D0]'
              }`}
            >
              {name}: {vis.toFixed(2)}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
