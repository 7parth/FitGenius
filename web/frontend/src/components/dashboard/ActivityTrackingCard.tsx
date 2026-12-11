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
import RubberSegment from '@/components/ui/RubberSegment'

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
      className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5 md:p-6 flex flex-col justify-between gap-5"
    >
      {/* Top Bar: Title + Metric Tabs + 1W/1M/3M Segment */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] text-[#D97850] flex items-center justify-center">
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              bar_chart
            </span>
          </span>
          <div>
            <h2 className="font-display text-xl font-semibold text-[#171717] leading-tight">
              Activity Tracking
            </h2>
            <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">{activeWindow}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RubberSegment
            items={METRIC_OPTIONS.map((option) => ({ value: option.key, label: option.label }))}
            value={metric}
            onChange={(value) => setMetric(value as ActivityMetric)}
            aria-label="Activity metric"
            size="sm"
            radius={4}
            trackColor="#F8F6F0"
            thumbColor="#191919"
            textColor="#68645F"
            activeTextColor="#F8F6F0"
          />

          <RubberSegment
            items={TIMEFRAMES.map((timeframe) => ({ value: timeframe.key, label: timeframe.label }))}
            value={period}
            onChange={(value) => setPeriod(value as Timeframe)}
            aria-label="Activity timeframe"
            size="sm"
            radius={4}
            trackColor="#F8F6F0"
            thumbColor="#191919"
            textColor="#68645F"
            activeTextColor="#F8F6F0"
          />
        </div>
      </div>

      {/* Left Totals Column + Right Integrated Smooth Spline Graph */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-3 flex md:flex-col justify-between md:justify-start gap-4 tabular-nums">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">Workouts This Week</p>
            <p className="text-2xl font-bold text-[#171717] mt-0.5">
              {sessionsThisWeek}
              <span className="text-[12px] font-normal text-[#68645F] ml-1.5">
                ({totalSessions} total)
              </span>
            </p>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">Total Time</p>
            <p className="text-xl font-bold text-[#171717] mt-0.5">
              {formatTotalHours(totalDurationMinutes)}
            </p>
          </div>

          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">Calories Burned</p>
            <p className="text-xl font-bold text-[#171717] mt-0.5">
              {formatCompactCalories(totalCalories)}
              <span className="text-[11px] font-normal text-[#68645F] ml-1">kcal</span>
            </p>
          </div>
        </div>

        <div className="md:col-span-9 h-44 relative rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] p-2">
          {isLoading ? (
            <div className="h-full flex items-center justify-center"><LoadingSpinner /></div>
          ) : chartData.length === 0 || !hasNonZero ? (
            <div className="h-full flex flex-col items-center justify-center p-4 text-center gap-2">
              <p className="text-[13px] font-medium text-[#68645F]">
                No completed workouts logged in this timeframe
              </p>
              <Link
                to="/workout/recommend"
                className="text-[12px] font-semibold text-[#171717] underline decoration-[#D97850] underline-offset-4 hover:text-[#BE603D]"
              >
                Start a workout to chart activity →
              </Link>
            </div>
          ) : (
            <>
              <div className="absolute right-3 top-2 z-10 pointer-events-none px-2.5 py-0.5 rounded-[2px] bg-[#191919] text-[11px] font-mono font-medium text-[#F8F6F0] tabular-nums">
                Peak ({peakPoint.label}): {peakPoint.value} {unit}
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 24, right: 8, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="activitySplineFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2F4858" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2F4858" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    stroke="#68645F"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis hide domain={[0, 'dataMax + 10']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#F8F6F0',
                      borderColor: '#DED9D0',
                      borderRadius: '4px',
                      color: '#171717',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [`${val} ${unit}`, 'Output']}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#2F4858"
                    strokeWidth={2.2}
                    fillOpacity={1}
                    fill="url(#activitySplineFill)"
                    dot={{ r: 3, fill: '#2F4858', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#D97850', stroke: '#F8F6F0', strokeWidth: 2 }}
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
