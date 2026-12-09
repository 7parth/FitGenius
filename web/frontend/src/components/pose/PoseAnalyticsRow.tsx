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
      ? 'text-[#FBBF24]'
      : tracking
      ? 'text-[#4ADE80]'
      : 'text-[#83CFFF]'
    : 'text-[#A1A1AA]'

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
            className="rounded-[20px] border border-white/[0.08] bg-[#1B1D22] p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#83CFFF]/15 text-[#83CFFF] flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
                    Real-time Tracking
                  </h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Form score per rep (Set {setNumber})
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-[#83CFFF] px-2.5 py-0.5 text-xs font-bold text-[#0E131B] tabular-nums">
                {Math.round(score)}%
              </span>
            </div>

            <div className="h-[168px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartRows} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="poseScoreGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#83CFFF" stopOpacity={0.3} />
                      <stop offset="90%" stopColor="#83CFFF" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="rep"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#A1A1AA', fontSize: 11 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[40, 60, 80, 100]}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#A1A1AA', fontSize: 11 }}
                    width={42}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const row = payload[0].payload as (typeof chartRows)[number]
                      return (
                        <div className="rounded-xl border border-white/[0.12] bg-[#151619]/95 px-3 py-2 text-xs shadow-xl">
                          <p className="font-semibold text-[#F5F5F7]">Rep #{row.rep}</p>
                          <p className="text-[#83CFFF] font-semibold tabular-nums">
                            Score: {row.score}% ({row.status === 'CANT_CHECK' ? "CAN'T CHECK" : row.status})
                          </p>
                          <p className="text-[#A1A1AA] tabular-nums">
                            ROM: {row.minAngle}°–{row.maxAngle}°
                          </p>
                        </div>
                      )
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#83CFFF"
                    strokeWidth={2.5}
                    fill="url(#poseScoreGradient)"
                    dot={{ r: 3.5, fill: '#83CFFF', stroke: '#101113', strokeWidth: 1.5 }}
                    activeDot={{ r: 5, fill: '#83CFFF', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        <div className={hasChartData ? 'grid grid-cols-1 gap-3' : 'contents'}>
          {/* Card 1: Tracked Joint */}
          <article className="rounded-[18px] border border-white/[0.08] bg-[#1B1D22] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#83CFFF]/15 text-[#83CFFF] flex items-center justify-center">
                <Target className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-medium text-[#A1A1AA]">Tracked Joint</span>
            </div>
            <div>
              <p className="font-display text-lg font-bold text-[#F5F5F7] tabular-nums">
                {jointAngle === null ? '—' : `${jointAngle}°`}
              </p>
              <p className="text-xs text-[#71717A] mt-0.5">{JOINT_DISPLAY_NAME[exerciseKey]}</p>
            </div>
          </article>

          {/* Card 2: Count / Good Depth */}
          <article className="rounded-[18px] border border-white/[0.08] bg-[#1B1D22] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#B89AF5]/15 text-[#B89AF5] flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-medium text-[#A1A1AA]">Count / Good depth</span>
            </div>
            <p className="font-display text-sm sm:text-base font-semibold text-[#F5F5F7] tabular-nums">
              {depthText}
            </p>
          </article>

          {/* Card 3: Tracking Status */}
          <article className="rounded-[18px] border border-white/[0.08] bg-[#1B1D22] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#4ADE80]/15 text-[#4ADE80] flex items-center justify-center">
                <Activity className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-medium text-[#A1A1AA]">Tracking status</span>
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
          className="rounded-[18px] border border-white/[0.08] bg-[#1B1D22] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#F5F5F7]">
              {setCompletedOrEnded ? 'Completed set summary' : 'Current set summary'}
            </h2>
            {summaryToShow.cantCheckReps > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{summaryToShow.cantCheckReps} rep(s) could not be fully checked</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-center gap-2.5 rounded-xl bg-[#4ADE80]/10 border border-[#4ADE80]/20 px-3.5 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
              <div>
                <strong className="block text-base text-[#4ADE80] tabular-nums">
                  {summaryToShow.goodReps}
                </strong>
                <span className="text-xs text-[#D1FAE5]">Good reps</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/20 px-3.5 py-2.5">
              <AlertTriangle className="h-4 w-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <div>
                <strong className="block text-base text-[#FBBF24] tabular-nums">
                  {summaryToShow.faultyReps}
                </strong>
                <span className="text-xs text-[#FEF3C7]">Faulty reps</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#23252B] border border-white/[0.06] px-3.5 py-2.5">
              <span className="text-[11px] uppercase tracking-wider text-[#71717A]">
                Most common fault
              </span>
              <p className="mt-0.5 text-xs font-medium text-[#F5F5F7]">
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
