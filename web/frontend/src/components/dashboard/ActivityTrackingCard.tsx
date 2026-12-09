import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { api } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

type Timeframe = '7d' | '30d' | '90d'
type ActivityMetric = 'duration' | 'calories' | 'volume'

const TIMEFRAMES: { key: Timeframe; label: string; windowLabel: string }[] = [
  { key: '7d', label: '1W', windowLabel: 'This Week' },
  { key: '30d', label: '1M', windowLabel: 'Last 30 Days' },
  { key: '90d', label: '3M', windowLabel: 'Last 90 Days' },
]

const METRIC_OPTIONS: { key: ActivityMetric; label: string; unit: string }[] = [
  { key: 'duration', label: 'Time', unit: 'min' },
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'volume', label: 'Volume', unit: 'kg' },
]

interface HistoryPoint {
  date: string
  value: number
}

function formatTotalHours(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h === 0) return `${m}m`
  return `${h}h ${m}m`
}

function formatCompactCalories(kcal: number): string {
  if (kcal >= 1000) return `${(kcal / 1000).toFixed(1)}k`
  return String(Math.round(kcal))
}

export function ActivityTrackingCard({
  sessionsThisWeek,
  totalSessions,
  totalDurationMinutes,
  totalCalories,
}: {
  sessionsThisWeek: number
  totalSessions: number
  totalDurationMinutes: number
  totalCalories: number
}) {
  const [period, setPeriod] = useState<Timeframe>('7d')
  const [metric, setMetric] = useState<ActivityMetric>('duration')

  const { data: history, isLoading } = useQuery<{ data: HistoryPoint[] }>({
    queryKey: ['dashboard-weekly-history', metric, period],
    queryFn: () =>
      api
        .get<{ data: HistoryPoint[] }>('/progress/history', { params: { metric, period } })
        .then((r) => r.data),
  })

  const rawPoints = history?.data ?? []
  const chartData = rawPoints.map((pt) => {
    const dt = pt.date.length === 10 ? new Date(`${pt.date}T00:00:00`) : new Date(pt.date)
    const label = Number.isNaN(dt.getTime())
      ? pt.date
      : period === '7d'
      ? dt.toLocaleDateString('en-US', { weekday: 'short' })
      : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return {
      label,
      value: Math.round((Number(pt.value) || 0) * 10) / 10,
    }
  })

  const hasNonZero = chartData.some((p) => p.value > 0)
  const peakPoint = chartData.reduce(
    (best, cur) => (cur.value > best.value ? cur : best),
    { label: '—', value: 0 },
  )
  const unit = METRIC_OPTIONS.find((m) => m.key === metric)?.unit ?? 'min'
  const activeWindow = TIMEFRAMES.find((t) => t.key === period)?.windowLabel ?? 'This Week'

  return (
    <section
      aria-label="Activity Tracking"
      className="glass-card rounded-[26px] p-5 md:p-6 flex flex-col justify-between gap-5"
    >
      {/* Top Bar: Title + Metric Tabs + 1W/1M/3M Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#93D5FF]/15 text-[#93D5FF] flex items-center justify-center">
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              bar_chart
            </span>
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-white leading-tight">
              Activity Tracking
            </h2>
            <p className="text-[12px] text-[#8E98AB]">{activeWindow}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-full bg-[#1C212E] border border-white/[0.06]">
            {METRIC_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMetric(opt.key)}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors ${
                  metric === opt.key
                    ? 'bg-white/[0.12] text-white font-semibold'
                    : 'text-[#8E98AB] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-0.5 rounded-full bg-[#1C212E] border border-white/[0.06]">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.key}
                type="button"
                onClick={() => setPeriod(tf.key)}
                className={`px-3 py-1 rounded-full text-[11.5px] font-semibold transition-all ${
                  period === tf.key
                    ? 'bg-[#93D5FF] text-[#0D131E]'
                    : 'text-[#8E98AB] hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Left Totals Column + Right Integrated Smooth Spline Graph */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-3 flex md:flex-col justify-between md:justify-start gap-4 tabular-nums">
          <div>
            <p className="text-[12px] text-[#8E98AB]">Workouts This Week</p>
            <p className="font-display text-2xl font-bold text-white mt-0.5">
              {sessionsThisWeek}
              <span className="text-[12px] font-normal text-[#8E98AB] ml-1.5">
                ({totalSessions} total)
              </span>
            </p>
          </div>

          <div>
            <p className="text-[12px] text-[#8E98AB]">Total Time</p>
            <p className="font-display text-xl font-bold text-white mt-0.5">
              {formatTotalHours(totalDurationMinutes)}
            </p>
          </div>

          <div>
            <p className="text-[12px] text-[#8E98AB]">Calories Burned</p>
            <p className="font-display text-xl font-bold text-white mt-0.5">
              {formatCompactCalories(totalCalories)}
              <span className="text-[11px] font-normal text-[#8E98AB] ml-1">kcal</span>
            </p>
          </div>
        </div>

        <div className="md:col-span-9 h-44 relative">
          {isLoading ? (
            <div className="h-full flex items-center justify-center"><LoadingSpinner /></div>
          ) : chartData.length === 0 || !hasNonZero ? (
            <div className="h-full rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.1] flex flex-col items-center justify-center p-4 text-center gap-2">
              <p className="text-[13px] font-medium text-[#D6DCE8]">
                No completed workouts logged in this timeframe
              </p>
              <Link
                to="/workout/recommend"
                className="text-[12px] font-semibold text-[#93D5FF] hover:underline"
              >
                Start a workout to chart activity →
              </Link>
            </div>
          ) : (
            <>
              <div className="absolute right-2 top-0 z-10 pointer-events-none px-2.5 py-1 rounded-full bg-[#242A3A]/95 border border-white/[0.12] text-[11px] font-semibold text-white tabular-nums shadow-md">
                Peak ({peakPoint.label}): {peakPoint.value} {unit}
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 24, right: 8, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="activitySplineFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7CC8FA" stopOpacity={0.36} />
                      <stop offset="95%" stopColor="#7CC8FA" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    stroke="#7F899E"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis hide domain={[0, 'dataMax + 10']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#191E2B',
                      borderColor: 'rgba(255,255,255,0.12)',
                      borderRadius: '14px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [`${val} ${unit}`, 'Output']}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#93D5FF"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#activitySplineFill)"
                    dot={{ r: 3, fill: '#93D5FF', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#00F0FF', stroke: '#0D131E', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
