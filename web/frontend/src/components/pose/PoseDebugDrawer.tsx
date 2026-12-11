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
      className="rounded-[6px] border border-[#C7C7C0] bg-[#FDF8F7] p-4 font-mono text-xs text-[#1C1B1B] transition-all duration-200"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E6DC] pb-2">
        <span className="font-semibold uppercase tracking-wider text-[#9E472A]">
          Dev Debug Overlay
        </span>
        <span className="text-[#5E5F5C] tabular-nums">
          Vis cutoff: {debugInfo.visibilityCutoff} &middot; Lost: {debugInfo.trackingLostMs}ms
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="text-[#767872]">Angle (smooth / raw): </span>
          <strong className="tabular-nums text-[#141413]">
            {debugInfo.smoothedAngle ?? '—'}° / {debugInfo.rawAngle ?? '—'}°
          </strong>
        </div>
        <div>
          <span className="text-[#767872]">Rep min / max: </span>
          <strong className="tabular-nums text-[#141413]">
            {debugInfo.minAngle ?? '—'}° / {debugInfo.maxAngle ?? '—'}°
          </strong>
        </div>
        <div>
          <span className="text-[#767872]">Phase / side: </span>
          <strong className="text-[#1D3557]">
            {debugInfo.phase} ({side ?? '—'})
          </strong>
        </div>
        <div>
          <span className="text-[#767872]">Session min / max: </span>
          <strong className="tabular-nums text-[#141413]">
            {debugInfo.sessionMinAngle ?? '—'}° / {debugInfo.sessionMaxAngle ?? '—'}°
          </strong>
        </div>
      </div>

      <div className="mt-2.5">
        <span className="text-[#767872]">Last rejection reason: </span>
        <strong className={debugInfo.rejectionReason ? 'text-[#78350F]' : 'text-[#2D6A4F]'}>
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
                  ? 'bg-[#FEF3C7] text-[#78350F] border border-[#F59E0B]/40'
                  : 'bg-[#F0EEE6] text-[#464742] border border-[#E8E6DC]'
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
