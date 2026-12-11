import { Activity, AlertTriangle, BarChart3, CheckCircle2, HelpCircle, SlidersHorizontal, Target } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CalibratedThresholds, PoseModelKey, RepResult, SetSummary } from '@/lib/pose'

const JOINT_DISPLAY_NAME: Record<PoseModelKey, string> = {
  squat: 'Knee Flexion',
  push_up: 'Elbow Flexion',
  bicep_curl: 'Elbow Flexion',
  shoulder_press: 'Elbow Extension',
  lunge: 'Front Knee Flexion',
}

interface PoseAnalyticsRowProps {
  exerciseKey: PoseModelKey
  jointAngle: number | null
  side: 'left' | 'right' | null
  cameraActive: boolean
  paused: boolean
  tracking: boolean
  cantCheckReason: string | null
  calibrated: CalibratedThresholds
  repHistory: RepResult[]
  setNumber: number
  score: number
  summaryToShow: SetSummary | null
  setCompletedOrEnded: boolean
}

export function PoseAnalyticsRow({
  exerciseKey,
  jointAngle,
  side,
  cameraActive,
  paused,
  tracking,
  cantCheckReason,
  calibrated,
  repHistory,
  setNumber,
  score,
  summaryToShow,
  setCompletedOrEnded,
}: PoseAnalyticsRowProps) {
  const depthText =
    exerciseKey === 'shoulder_press'
      ? `Lockout ≥ ${calibrated.upAngle}° / ${calibrated.goodUpAngle ?? calibrated.upAngle}°`
      : `Count ≤ ${calibrated.countDownAngle}° / Good ≤ ${calibrated.goodDownAngle}°`

  const statusText = cameraActive
    ? paused
      ? 'Paused'
      : tracking
      ? `Live · ${side ?? '—'} side`
      : `Live · ${cantCheckReason ?? 'not visible'}`
    : 'Camera off'

  const statusColorClass = cameraActive
    ? paused
      ? 'text-[#78350F]'
      : tracking
      ? 'text-[#2D6A4F]'
      : 'text-[#1D3557]'
    : 'text-[#5E5F5C]'

  const hasChartData = repHistory.length > 0
  const chartRows = repHistory.map((item) => ({
    rep: String(item.repNumber),
    score: Math.round(item.score),
    minAngle: Math.round(item.minAngle),
    maxAngle: Math.round(item.maxAngle),
    status: item.status,
  }))

  return (
    <div className="space-y-4">
      {/* 3 Compact Metric Cards + Optional Real-Time Per-Rep Chart */}
      <div
        className={
          hasChartData
            ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4 items-stretch'
            : 'grid grid-cols-1 sm:grid-cols-3 gap-3.5'
        }
      >
        {hasChartData && (
          <section
            aria-label="Real-time Tracking"
            className="rounded-[6px] border border-[#E8E6DC] bg-[#F0EEE6] p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-[4px] bg-[#E3DACC] text-[#1D3557] flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#141413]">
                    Real-time Tracking
                  </h2>
                  <p className="text-xs text-[#5E5F5C]">
                    Form score per rep (Set {setNumber})
                  </p>
                </div>
              </div>

              <span className="rounded-[4px] bg-[#141413] px-2.5 py-0.5 font-mono text-xs font-medium text-[#FAF9F5] tabular-nums">
                {Math.round(score)}%
              </span>
            </div>

            <div className="h-[168px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartRows} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="poseScoreGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1D3557" stopOpacity={0.2} />
                      <stop offset="90%" stopColor="#1D3557" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E8E6DC" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="rep"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#87867F', fontSize: 11 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[40, 60, 80, 100]}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#87867F', fontSize: 11 }}
                    width={42}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const row = payload[0].payload as (typeof chartRows)[number]
                      return (
                        <div className="rounded-[4px] border border-[#C7C7C0] bg-[#FAF9F5] px-3 py-2 text-xs shadow-sm">
                          <p className="font-semibold text-[#141413]">Rep #{row.rep}</p>
                          <p className="font-mono text-[#1D3557] font-medium tabular-nums">
                            Score: {row.score}% ({row.status === 'CANT_CHECK' ? "CAN'T CHECK" : row.status})
                          </p>
                          <p className="font-mono text-[#5E5F5C] tabular-nums">
                            ROM: {row.minAngle}°–{row.maxAngle}°
                          </p>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#1D3557"
                    strokeWidth={2.5}
                    fill="url(#poseScoreGradient)"
                    dot={{ r: 3.5, fill: '#D97757', stroke: '#FAF9F5', strokeWidth: 1.5 }}
                    activeDot={{ r: 5, fill: '#D97757', stroke: '#141413', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <div className={hasChartData ? 'grid grid-cols-1 gap-3' : 'contents'}>
          {/* Card 1: Tracked Joint */}
          <article className="rounded-[6px] border border-[#E8E6DC] bg-[#F0EEE6] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-[4px] bg-[#E3DACC] text-[#1D3557] flex items-center justify-center">
                <Target className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#5E5F5C]">Tracked Joint</span>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-[#141413] tabular-nums">
                {jointAngle === null ? '—' : `${jointAngle}°`}
              </p>
              <p className="text-xs text-[#5E5F5C] mt-0.5">{JOINT_DISPLAY_NAME[exerciseKey]}</p>
            </div>
          </article>

          {/* Card 2: Count / Good Depth */}
          <article className="rounded-[6px] border border-[#E8E6DC] bg-[#F0EEE6] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-[4px] bg-[#E3DACC] text-[#9E472A] flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#5E5F5C]">Count / Good depth</span>
            </div>
            <p className="font-mono text-sm sm:text-base font-medium text-[#141413] tabular-nums">
              {depthText}
            </p>
          </article>

          {/* Card 3: Tracking Status */}
          <article className="rounded-[6px] border border-[#E8E6DC] bg-[#F0EEE6] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-[4px] bg-[#E8F2EC] text-[#2D6A4F] flex items-center justify-center">
                <Activity className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#5E5F5C]">Tracking status</span>
            </div>
            <p className={`font-display text-sm sm:text-base font-semibold tabular-nums ${statusColorClass}`}>
              {statusText}
            </p>
          </article>
        </div>
      </div>

      {/* Per-Set Form Breakdown Summary when active */}
      {summaryToShow && (
        <section
          aria-label="Set form summary"
          className="rounded-[6px] border border-[#E8E6DC] bg-[#F0EEE6] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#141413]">
              {setCompletedOrEnded ? 'Completed set summary' : 'Current set summary'}
            </h2>
            {summaryToShow.cantCheckReps > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-[#5E5F5C]">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{summaryToShow.cantCheckReps} rep(s) could not be fully checked</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-center gap-2.5 rounded-[4px] bg-[#E8F2EC] border border-[#2D6A4F]/25 px-3.5 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#2D6A4F] shrink-0" aria-hidden="true" />
              <div>
                <strong className="block text-base text-[#2D6A4F] font-mono tabular-nums">
                  {summaryToShow.goodReps}
                </strong>
                <span className="text-xs text-[#2D6A4F]">Good reps</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-[4px] bg-[#FEF3C7] border border-[#F59E0B]/35 px-3.5 py-2.5">
              <AlertTriangle className="h-4 w-4 text-[#78350F] shrink-0" aria-hidden="true" />
              <div>
                <strong className="block text-base text-[#78350F] font-mono tabular-nums">
                  {summaryToShow.faultyReps}
                </strong>
                <span className="text-xs text-[#78350F]">Faulty reps</span>
              </div>
            </div>

            <div className="rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC] px-3.5 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5E5F5C]">
                Most common fault
              </span>
              <p className="mt-0.5 text-xs font-medium text-[#141413]">
                {summaryToShow.mostCommonFault
                  ? `${summaryToShow.mostCommonFault.text} (${summaryToShow.mostCommonFault.count}×)`
                  : 'None — clean set!'}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
