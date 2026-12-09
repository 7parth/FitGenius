import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { nutritionApi } from '@/lib/api'
import { getLocalIsoDate } from '@/lib/utils'
import type { NutritionHistoryPoint, NutritionHistoryResponse } from './types'

type TrendWindow = 7 | 30 | 90

const FILTER_OPTIONS: { days: TrendWindow; label: string }[] = [
  { days: 7, label: '7D' },
  { days: 30, label: '30D' },
  { days: 90, label: '90D' },
]

interface CalorieTrendCardProps {
  selectedDate: string
  targetCalories: number
}

interface ChartRow {
  date: string
  label: string
  fullDate: string
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
}

function buildFallbackSeries(endDateIso: string, days: TrendWindow): ChartRow[] {
  const anchor = new Date(`${endDateIso}T00:00:00`)
  const rows: ChartRow[] = []
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(anchor)
    dt.setDate(anchor.getDate() - i)
    const iso = getLocalIsoDate(dt)
    rows.push({
      date: iso,
      label:
        days === 7
          ? dt.toLocaleDateString('en-US', { weekday: 'short' })
          : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      fullDate: dt.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    })
  }
  return rows
}

function formatYAxisTick(value: number): string {
  if (value === 0) return '0'
  if (value >= 1000) {
    const k = value / 1000
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`
  }
  return String(value)
}

export function CalorieTrendCard({
  selectedDate,
  targetCalories,
}: CalorieTrendCardProps) {
  const [days, setDays] = useState<TrendWindow>(7)

  const historyQuery = useQuery<NutritionHistoryResponse | null>({
    queryKey: ['nutrition-history', days, selectedDate],
    queryFn: async () => {
      try {
        const res = await nutritionApi.getHistory(days, selectedDate)
        return res ?? null
      } catch {
        return null
      }
    },
  })

  const rawPoints: NutritionHistoryPoint[] = Array.isArray(historyQuery.data?.points)
    ? historyQuery.data.points
    : []

  const chartData: ChartRow[] =
    rawPoints.length > 0
      ? rawPoints.map((pt) => {
          const dt = new Date(`${pt.date}T00:00:00`)
          const valid = !Number.isNaN(dt.getTime())
          return {
            date: pt.date,
            label: valid
              ? days === 7
                ? dt.toLocaleDateString('en-US', { weekday: 'short' })
                : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : pt.date,
            fullDate: valid
              ? dt.toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })
              : pt.date,
            calories: Math.round(pt.calories ?? 0),
            proteinG: Math.round(pt.protein_g ?? 0),
            carbsG: Math.round(pt.carbs_g ?? 0),
            fatG: Math.round(pt.fat_g ?? 0),
          }
        })
      : buildFallbackSeries(selectedDate, days)

  const hasLoggedCalories = chartData.some((row) => row.calories > 0)
  const effectiveGoal = historyQuery.data?.target_calories ?? targetCalories
  const maxCal = Math.max(effectiveGoal + 500, ...chartData.map((r) => r.calories), 2500)
  const yDomainMax = Math.ceil(maxCal / 1000) * 1000
  const yTicks: number[] = []
  const step = yDomainMax >= 5000 ? 1500 : 1000
  for (let v = 0; v <= yDomainMax; v += step) {
    yTicks.push(v)
  }

  return (
    <article
      aria-label="Calorie Trend"
      className="glass-card rounded-[24px] p-5 md:p-6 h-full flex flex-col justify-between gap-4 border border-white/[0.08]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-[#93D5FF]/15 text-[#93D5FF] flex items-center justify-center">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-base md:text-lg font-semibold text-white">
              Calorie Trend
            </h2>
          </div>
        </div>

        <div
          role="group"
          aria-label="Calorie trend timeframe"
          className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/[0.08] p-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = days === opt.days
            return (
              <button
                key={opt.days}
                type="button"
                aria-pressed={active}
                onClick={() => setDays(opt.days)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#93D5FF] text-[#0B0D14] shadow-sm'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="relative flex-1 min-h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 20, right: 16, left: -16, bottom: 2 }}
          >
            <defs>
              <linearGradient id="calorieTrendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7CC8FF" stopOpacity={0.32} />
                <stop offset="85%" stopColor="#7CC8FF" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke="rgba(255, 255, 255, 0.06)"
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#9CA3AF', fontSize: 11 }}
              minTickGap={days === 7 ? 8 : 26}
              dy={8}
            />

            <YAxis
              domain={[0, yDomainMax]}
              ticks={yTicks}
              tickFormatter={formatYAxisTick}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#9CA3AF', fontSize: 11 }}
              width={44}
            />

            <ReferenceLine
              y={effectiveGoal}
              stroke="rgba(255, 255, 255, 0.28)"
              strokeDasharray="4 4"
              label={{
                value: `Goal (${effectiveGoal.toLocaleString()})`,
                position: 'insideTopRight',
                fill: '#9CA3AF',
                fontSize: 11,
                dy: -16,
              }}
            />

            <Tooltip
              cursor={{ stroke: 'rgba(147, 213, 255, 0.35)', strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const row = payload[0].payload as ChartRow
                const delta = row.calories - effectiveGoal
                return (
                  <div className="rounded-xl bg-[#0F141F]/95 border border-white/[0.12] px-3.5 py-2.5 shadow-xl text-xs space-y-1">
                    <p className="font-semibold text-white">{row.fullDate}</p>
                    <p className="text-[#93D5FF] font-semibold tabular-nums">
                      {row.calories.toLocaleString()} Cal consumed
                    </p>
                    <p className="text-[#9CA3AF] tabular-nums">
                      Goal: {effectiveGoal.toLocaleString()} Cal (
                      {delta >= 0 ? `+${delta}` : delta} Cal)
                    </p>
                  </div>
                )
              }}
            />

            <Area
              type="monotone"
              dataKey="calories"
              stroke="#7CC8FF"
              strokeWidth={2.5}
              fill="url(#calorieTrendGradient)"
              dot={
                days === 7
                  ? {
                      r: 3.5,
                      fill: '#93D5FF',
                      stroke: '#0B0D14',
                      strokeWidth: 1.5,
                    }
                  : false
              }
              activeDot={{
                r: 5.5,
                fill: '#93D5FF',
                stroke: '#FFFFFF',
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>

        {!historyQuery.isLoading && !hasLoggedCalories && (
          <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center">
            <span className="rounded-full bg-[#111521]/90 border border-white/[0.08] px-3 py-1 text-[11px] text-[#9CA3AF]">
              Log meals to populate your {days}-day trend
            </span>
          </div>
        )}
      </div>
    </article>
  )
}
