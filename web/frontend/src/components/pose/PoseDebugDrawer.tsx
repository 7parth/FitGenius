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
      className="rounded-[18px] border border-[#67DDF5]/30 bg-[#14161A] p-4 font-mono text-xs text-[#F5F5F7] transition-all duration-200"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
        <span className="font-bold uppercase tracking-wider text-[#67DDF5]">
          Dev Debug Overlay
        </span>
        <span className="text-[#A1A1AA] tabular-nums">
          Vis cutoff: {debugInfo.visibilityCutoff} &middot; Lost: {debugInfo.trackingLostMs}ms
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="text-[#71717A]">Angle (smooth / raw): </span>
          <strong className="tabular-nums text-[#F5F5F7]">
            {debugInfo.smoothedAngle ?? '—'}° / {debugInfo.rawAngle ?? '—'}°
          </strong>
        </div>
        <div>
          <span className="text-[#71717A]">Rep min / max: </span>
          <strong className="tabular-nums text-[#F5F5F7]">
            {debugInfo.minAngle ?? '—'}° / {debugInfo.maxAngle ?? '—'}°
          </strong>
        </div>
        <div>
          <span className="text-[#71717A]">Phase / side: </span>
          <strong className="text-[#83CFFF]">
            {debugInfo.phase} ({side ?? '—'})
          </strong>
        </div>
        <div>
          <span className="text-[#71717A]">Session min / max: </span>
          <strong className="tabular-nums text-[#F5F5F7]">
            {debugInfo.sessionMinAngle ?? '—'}° / {debugInfo.sessionMaxAngle ?? '—'}°
          </strong>
        </div>
      </div>

      <div className="mt-2.5">
        <span className="text-[#71717A]">Last rejection reason: </span>
        <strong className={debugInfo.rejectionReason ? 'text-[#FBBF24]' : 'text-[#4ADE80]'}>
          {debugInfo.rejectionReason ?? 'None'}
        </strong>
      </div>

      {Object.keys(debugInfo.landmarkVisibility).length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {Object.entries(debugInfo.landmarkVisibility).map(([name, vis]) => (
            <span
              key={name}
              className={`rounded-md px-2 py-0.5 tabular-nums ${
                vis < debugInfo.visibilityCutoff
                  ? 'bg-[#FBBF24]/20 text-[#FDE68A] border border-[#FBBF24]/30'
                  : 'bg-[#23252B] text-[#A1A1AA] border border-white/[0.06]'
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
