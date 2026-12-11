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
      ? 'text-[#7A4F17]'
      : tracking
      ? 'text-[#2F5D4A]'
      : 'text-[#2F4858]'
    : 'text-[#68645F]'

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
            className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-[4px] bg-[#EBE6DC] text-[#2F4858] flex items-center justify-center border border-[#DED9D0]">
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#171717]">
                    Real-time Tracking
                  </h2>
                  <p className="text-xs text-[#68645F]">
                    Form score per rep (Set {setNumber})
                  </p>
                </div>
              </div>

              <span className="rounded-[4px] bg-[#191919] px-2.5 py-0.5 font-mono text-xs font-medium text-[#F8F6F0] tabular-nums">
                {Math.round(score)}%
              </span>
            </div>

            <div className="h-[168px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartRows} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="poseScoreGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2F4858" stopOpacity={0.2} />
                      <stop offset="90%" stopColor="#2F4858" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#DED9D0" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="rep"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#68645F', fontSize: 11 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[40, 60, 80, 100]}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#68645F', fontSize: 11 }}
                    width={42}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const row = payload[0].payload as (typeof chartRows)[number]
                      return (
                        <div className="rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0] px-3 py-2 text-xs shadow-sm">
                          <p className="font-semibold text-[#171717]">Rep #{row.rep}</p>
                          <p className="font-mono text-[#2F4858] font-medium tabular-nums">
                            Score: {row.score}% ({row.status === 'CANT_CHECK' ? "CAN'T CHECK" : row.status})
                          </p>
                          <p className="font-mono text-[#68645F] tabular-nums">
                            ROM: {row.minAngle}°–{row.maxAngle}°
                          </p>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#2F4858"
                    strokeWidth={2.5}
                    fill="url(#poseScoreGradient)"
                    dot={{ r: 3.5, fill: '#D97850', stroke: '#F8F6F0', strokeWidth: 1.5 }}
                    activeDot={{ r: 5, fill: '#D97850', stroke: '#191919', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <div className={hasChartData ? 'grid grid-cols-1 gap-3' : 'contents'}>
          {/* Card 1: Tracked Joint */}
          <article className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-[4px] bg-[#EBE6DC] text-[#2F4858] flex items-center justify-center">
                <Target className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#68645F]">Tracked Joint</span>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-[#171717] tabular-nums">
                {jointAngle === null ? '—' : `${jointAngle}°`}
              </p>
              <p className="text-xs text-[#68645F] mt-0.5">{JOINT_DISPLAY_NAME[exerciseKey]}</p>
            </div>
          </article>

          {/* Card 2: Count / Good Depth */}
          <article className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-[4px] bg-[#EBE6DC] text-[#BE603D] flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#68645F]">Count / Good depth</span>
            </div>
            <p className="font-mono text-sm sm:text-base font-medium text-[#171717] tabular-nums">
              {depthText}
            </p>
          </article>

          {/* Card 3: Tracking Status */}
          <article className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-[4px] bg-[#E7EFEA] text-[#2F5D4A] flex items-center justify-center">
                <Activity className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#68645F]">Tracking status</span>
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
          className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#171717]">
              {setCompletedOrEnded ? 'Completed set summary' : 'Current set summary'}
            </h2>
            {summaryToShow.cantCheckReps > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-[#68645F]">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{summaryToShow.cantCheckReps} rep(s) could not be fully checked</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-center gap-2.5 rounded-[4px] bg-[#E7EFEA] border border-[#2F5D4A]/25 px-3.5 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#2F5D4A] shrink-0" aria-hidden="true" />
              <div>
                <strong className="block text-base text-[#2F5D4A] font-mono tabular-nums">
                  {summaryToShow.goodReps}
                </strong>
                <span className="text-xs text-[#2F5D4A]">Good reps</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-[4px] bg-[#F7ECD9] border border-[#B7792B]/35 px-3.5 py-2.5">
              <AlertTriangle className="h-4 w-4 text-[#7A4F17] shrink-0" aria-hidden="true" />
              <div>
                <strong className="block text-base text-[#7A4F17] font-mono tabular-nums">
                  {summaryToShow.faultyReps}
                </strong>
                <span className="text-xs text-[#7A4F17]">Faulty reps</span>
              </div>
            </div>

            <div className="rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3.5 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#68645F]">
                Most common fault
              </span>
              <p className="mt-0.5 text-xs font-medium text-[#171717]">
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
