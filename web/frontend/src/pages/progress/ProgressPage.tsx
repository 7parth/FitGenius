import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { api } from '@/lib/api'
import { getLocalIsoDate } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import RubberSegment from '@/components/ui/RubberSegment'

const PERIODS = ['7d', '30d', '90d', '1y'] as const
const METRICS = [
  { key: 'volume', label: 'Volume (kg)' },
  { key: 'duration', label: 'Duration (min)' },
  { key: 'calories', label: 'Calories (kcal)' },
  { key: 'sessions', label: 'Sessions' },
] as const

type Period = (typeof PERIODS)[number]
type Metric = (typeof METRICS)[number]['key']

interface HistoryPoint {
  date: string
  value: number
}

interface PersonalRecordItem {
  exercise_id: string
  exercise_name: string
  record_weight_kg: number | null
  record_reps: number | null
  achieved_at: string
}

interface CalendarDay {
  date: string
  count: number
  intensity: number
}

interface WearableEntry {
  id: string
  recorded_at: string
  sleep_hours?: number | null
  hrv_ms?: number | null
  resting_heart_rate?: number | null
  recovery_score?: number | null
}

export default function ProgressPage() {
  const [period, setPeriod] = useState<Period>('30d')
  const [metric, setMetric] = useState<Metric>('volume')

  const summaryQuery = useQuery({
    queryKey: ['progress-summary'],
    queryFn: () => api.get('/progress/summary').then((r) => r.data),
  })
  const { data: summary, isLoading: summaryLoading } = summaryQuery

  const historyQuery = useQuery<{ data: HistoryPoint[] }>({
    queryKey: ['progress-history', metric, period],
    queryFn: () =>
      api.get('/progress/history', { params: { metric, period } }).then((r) => r.data),
  })
  const { data: history, isLoading: historyLoading } = historyQuery

  const recordsQuery = useQuery<PersonalRecordItem[]>({
    queryKey: ['progress-records'],
    queryFn: () => api.get('/progress/records').then((r) => r.data),
  })
  const { data: records = [], isLoading: recordsLoading } = recordsQuery

  const currentYear = new Date().getFullYear()
  const calendarQuery = useQuery<{ year: number; data: CalendarDay[] }>({
    queryKey: ['progress-calendar', currentYear],
    queryFn: () =>
      api.get('/progress/activity-calendar', { params: { year: currentYear } }).then((r) => r.data),
  })
  const { data: calendar } = calendarQuery

  const fatigueQuery = useQuery({
    queryKey: ['wearable-fatigue', 'header'],
    staleTime: 60_000,
    queryFn: () => api.get('/wearables/fatigue').then((r) => r.data),
  })
  const { data: fatigue } = fatigueQuery

  const wearablesQuery = useQuery<WearableEntry[]>({
    queryKey: ['wearable-data', 'progress', 7],
    queryFn: () => api.get('/wearables/data', { params: { page_size: 7 } }).then((r) => r.data),
  })
  const { data: wearables = [] } = wearablesQuery

  const queries = [summaryQuery, historyQuery, recordsQuery, calendarQuery, fatigueQuery, wearablesQuery]
  const refreshing = queries.some(query => query.isFetching)
  const loadFailed = queries.some(query => query.isError)
  const chartData = (history?.data ?? []).map((p) => ({
    date: p.date.includes('T')
      ? new Date(p.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : p.date.slice(5),
    value: Math.round((Number(p.value) || 0) * 10) / 10,
  }))

  const totalVolumeKg = Math.round(summary?.total_volume_kg ?? 0)
  const totalSessions = summary?.total_sessions ?? 0
  const totalDurationHrs = Math.round(((summary?.total_duration_minutes ?? 0) / 60) * 10) / 10
  const streakDays = summary?.current_streak_days ?? 0

  // Build 12-week (84-day) activity matrix ending today
  const calendarMap = new Map<string, CalendarDay>()
  for (const d of calendar?.data ?? []) {
    calendarMap.set(d.date.slice(0, 10), d)
  }
  const heatmapDays = Array.from({ length: 84 }, (_, idx) => {
    const dt = new Date()
    dt.setDate(dt.getDate() - (83 - idx))
    const iso = getLocalIsoDate(dt)
    const entry = calendarMap.get(iso)
    return {
      iso,
      count: entry?.count ?? 0,
      intensity: entry?.intensity ?? 0,
    }
  })

  // Last 7 wearable readings for dual Sleep & HRV trend
  const wearableTrend = [...wearables]
    .slice(0, 7)
    .reverse()
    .map((w) => ({
      date: w.recorded_at ? w.recorded_at.slice(5, 10) : '',
      sleep: w.sleep_hours != null ? Number(w.sleep_hours) : null,
      hrv: w.hrv_ms != null ? Math.round(Number(w.hrv_ms)) : null,
    }))

  const latestWearable = wearables[0]
  const fatigueLevel = fatigue?.fatigue_level as string | undefined
  const fatigueStyles =
    fatigueLevel === 'RECOVERY'
      ? 'bg-error-container text-on-error-container border-on-error/30'
      : fatigueLevel === 'REDUCED'
      ? 'bg-warning-container text-on-warning-container border-warning/30'
      : 'bg-secondary-container text-on-secondary-container border-secondary/30'

  const exportCsv = () => {
    const headers = 'date,metric,value\n'
    const rows = chartData.map((d) => `${d.date},${metric},${d.value}`).join('\n')
    const blob = new Blob([headers + rows], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fitgenius-progress-${metric}-${period}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6 pb-12 text-[#1C1B1B]">
      {/* Header + Period Switcher + Export */}
      <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 border-b border-[#E8E6DC] pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#9E472A] font-medium">
            Training Analytics &amp; Recovery
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] mt-1">
            Progress &amp; Telemetry
          </h1>
          <p className="text-sm text-[#464742] mt-1">
            Track workload progression, personal records, training consistency, and wearable recovery signals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <RubberSegment
            items={[...PERIODS]}
            value={period}
            onChange={(value) => setPeriod(value as Period)}
            aria-label="Progress timeframe"
            size="sm"
            radius={4}
            trackColor="#F0EEE6"
            thumbColor="#141413"
            textColor="#464742"
            activeTextColor="#FAF9F5"
          />

          <button
            type="button"
            disabled={refreshing}
            onClick={() => queries.forEach(query => void query.refetch())}
            className="rounded-[2px] px-3 py-2 text-sm font-medium text-[#9E472A] hover:bg-[#E3DACC] disabled:text-[#87867F] transition-colors"
          >
            {refreshing ? 'Updating…' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={chartData.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#FDF8F7] hover:bg-[#E3DACC] border border-[#C7C7C0] text-[#141413] text-sm font-medium disabled:opacity-40 transition-colors"
          >
            <span className="material-symbols-outlined text-base text-[#9E472A]" aria-hidden="true">
              download
            </span>
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {loadFailed && <p role="alert" className="text-sm text-[#BA1A1A]">Some progress data could not be loaded. Use Refresh to try again.</p>}

      {/* Top 4 KPI Bento Cards */}
      <section aria-label="Lifetime training summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <KpiPod
          label="Total Volume Lifted"
          value={summaryLoading ? '…' : `${totalVolumeKg.toLocaleString()} kg`}
          subtext={`${summary?.sessions_this_month ?? 0} sessions this month`}
          icon="fitness_center"
          accent="primary"
        />
        <KpiPod
          label="Completed Sessions"
          value={summaryLoading ? '…' : String(totalSessions)}
          subtext={summary?.weekly_session_target ? `${summary.sessions_this_week} of ${summary.weekly_session_target} weekly sessions` : `${summary?.sessions_this_week ?? 0} sessions this week`}
          icon="task_alt"
          accent="secondary"
        />
        <KpiPod
          label="Training Time"
          value={summaryLoading ? '…' : `${totalDurationHrs} hrs`}
          subtext={`Avg ${Math.round(summary?.avg_session_duration_minutes ?? 0)} min / workout`}
          icon="schedule"
          accent="tertiary"
        />
        <KpiPod
          label="Current Streak"
          value={summaryLoading ? '…' : `${streakDays} days`}
          subtext={`${Math.round(summary?.total_calories ?? 0).toLocaleString()} kcal burned total`}
          icon="local_fire_department"
          accent="primary"
        />
      </section>

      {/* Main Workload Trend Card */}
      <section className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#141413]">
              Workload &amp; Volume Trends
            </h2>
            <p className="text-xs text-[#5E5F5C]">
              Persisted session metrics across the selected {period} window
            </p>
          </div>

          <RubberSegment
            items={METRICS.map((item) => ({
              value: item.key,
              label: (
                <span title={item.label}>
                  {item.key === 'duration' ? 'Time' : item.key === 'calories' ? 'Calories' : item.key === 'volume' ? 'Volume' : 'Sessions'}
                </span>
              ),
            }))}
            value={metric}
            onChange={(value) => setMetric(value as Metric)}
            aria-label="Progress chart metric"
            size="sm"
            radius={4}
            trackColor="#FDF8F7"
            thumbColor="#141413"
            textColor="#464742"
            activeTextColor="#FAF9F5"
          />
        </div>

        <div className="h-72 w-full">
          {historyLoading ? (
            <div className="h-full flex items-center justify-center"><LoadingSpinner /></div>
          ) : chartData.length === 0 ? (
            <div className="h-full rounded-[4px] bg-[#FDF8F7] border border-dashed border-[#C7C7C0] flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-base font-semibold text-[#141413]">No workout data recorded in this period</p>
              <p className="text-sm text-[#5E5F5C]">
                Complete a workout session to chart your {metric} trends here.
              </p>
              <Link
                to="/workout/recommend"
                className="px-4 py-2 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] font-medium text-sm transition-colors"
              >
                Start a Workout
              </Link>
            </div>
          ) : metric === 'sessions' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E6DC" />
                <XAxis dataKey="date" stroke="#87867F" fontSize={11} tickLine={false} />
                <YAxis stroke="#87867F" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF9F5',
                    borderColor: '#C7C7C0',
                    borderRadius: '4px',
                    color: '#1C1B1B',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" fill="#2D6A4F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="progressMetricGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D3557" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#1D3557" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E6DC" />
                <XAxis dataKey="date" stroke="#87867F" fontSize={11} tickLine={false} />
                <YAxis stroke="#87867F" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF9F5',
                    borderColor: '#C7C7C0',
                    borderRadius: '4px',
                    color: '#1C1B1B',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#1D3557"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#progressMetricGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Personal Records 2x2 Grid + 12-Week Activity Consistency Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Personal Records (6 cols) */}
        <section className="lg:col-span-6 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#141413]">Personal Records</h2>
              <p className="text-xs text-[#5E5F5C]">
                Heaviest logged working weights across exercises
              </p>
            </div>
            <span className="material-symbols-outlined text-2xl text-[#9E472A]" aria-hidden="true">
              emoji_events
            </span>
          </div>

          {recordsLoading ? (
            <div className="py-10 flex justify-center"><LoadingSpinner /></div>
          ) : records.length === 0 ? (
            <div className="rounded-[4px] bg-[#FDF8F7] border border-dashed border-[#C7C7C0] p-6 text-center text-sm text-[#5E5F5C]">
              Complete weighted sets during workouts to record your personal bests.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
              {records.slice(0, 6).map((pr) => (
                <article
                  key={pr.exercise_id}
                  className="rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC] p-4 space-y-1.5"
                >
                  <p className="font-semibold text-[#141413] truncate">{pr.exercise_name}</p>
                  <p className="font-mono text-lg text-[#9E472A] font-semibold">
                    {pr.record_weight_kg != null ? `${pr.record_weight_kg} kg` : 'Bodyweight'}
                    {pr.record_reps != null ? ` × ${pr.record_reps}` : ''}
                  </p>
                  <p className="font-mono text-xs text-[#5E5F5C]">
                    {pr.achieved_at ? new Date(pr.achieved_at).toLocaleDateString() : 'Logged PR'}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Activity Consistency Heatmap (6 cols) */}
        <section className="lg:col-span-6 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#141413]">
                Activity Consistency
              </h2>
              <p className="text-xs text-[#5E5F5C]">
                12-week workout cadence ({currentYear})
              </p>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#5E5F5C]">
              <span>Less</span>
              <span className="w-3 h-3 rounded-[2px] bg-[#EBE7E6] border border-[#E8E6DC]" />
              <span className="w-3 h-3 rounded-[2px] bg-[#E3DACC] border border-[#C7C7C0]" />
              <span className="w-3 h-3 rounded-[2px] bg-[#D97757]/60 border border-[#D97757]/50" />
              <span className="w-3 h-3 rounded-[2px] bg-[#D97757] border border-[#D97757]" />
              <span>More</span>
            </div>
          </div>

          <div
            className="grid grid-cols-12 gap-1.5 pt-1"
            role="img"
            aria-label="84-day workout consistency heatmap"
          >
            {heatmapDays.map((day) => {
              const colorClass =
                day.intensity === 0
                  ? 'bg-[#EBE7E6] border-[#E8E6DC]'
                  : day.intensity === 1
                  ? 'bg-[#E3DACC] border-[#C7C7C0]'
                  : day.intensity === 2
                  ? 'bg-[#D97757]/60 border-[#D97757]/50'
                  : 'bg-[#D97757] border-[#D97757]'
              return (
                <div
                  key={day.iso}
                  title={`${day.iso}: ${day.count} workout(s)`}
                  className={`aspect-square rounded-[2px] border ${colorClass}`}
                />
              )
            })}
          </div>
          <p className="font-mono text-xs text-[#5E5F5C]">
            {heatmapDays.filter((d) => d.count > 0).length} active days in the past 12 weeks.
          </p>
        </section>
      </div>

      {/* Wearable Recovery Summary & 7-Day Sleep/HRV Chart */}
      <section className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-semibold text-[#141413]">
                Wearable Recovery Summary
              </h2>
              {fatigueLevel && (
                <span className={`px-2.5 py-0.5 rounded-[4px] border font-mono text-xs font-medium ${fatigueStyles}`}>
                  {fatigueLevel}
                </span>
              )}
            </div>
            <p className="text-sm text-[#464742]">
              {fatigue?.recommendation_note ||
                'Connect or log recovery telemetry in Wearables to unlock Sleep and HRV trends.'}
            </p>
          </div>
          <Link
            to="/wearables"
            className="px-4 py-2 rounded-[2px] bg-[#FDF8F7] hover:bg-[#E3DACC] border border-[#C7C7C0] text-[#141413] text-sm font-medium transition-colors"
          >
            Open Wearables →
          </Link>
        </div>

        {wearableTrend.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-4 grid grid-cols-2 gap-3 tabular-nums">
              <MiniStat label="Recovery" value={latestWearable?.recovery_score != null ? `${latestWearable.recovery_score}%` : '—'} />
              <MiniStat label="HRV" value={latestWearable?.hrv_ms != null ? `${Math.round(latestWearable.hrv_ms)} ms` : '—'} />
              <MiniStat label="Resting HR" value={latestWearable?.resting_heart_rate != null ? `${latestWearable.resting_heart_rate} bpm` : '—'} />
              <MiniStat label="Sleep" value={latestWearable?.sleep_hours != null ? `${latestWearable.sleep_hours} h` : '—'} />
            </div>
            <div className="lg:col-span-8 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={wearableTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E6DC" />
                  <XAxis dataKey="date" stroke="#87867F" fontSize={11} tickLine={false} />
                  <YAxis stroke="#87867F" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF9F5',
                      borderColor: '#C7C7C0',
                      borderRadius: '4px',
                      color: '#1C1B1B',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="hrv" name="HRV (ms)" stroke="#1D3557" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="sleep" name="Sleep (hrs)" stroke="#2D6A4F" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="rounded-[4px] bg-[#FDF8F7] border border-dashed border-[#C7C7C0] p-5 text-sm text-[#5E5F5C]">
            No wearable readings logged yet. Visit the <Link to="/wearables" className="text-[#9E472A] font-medium underline">Wearables</Link> page to add a reading.
          </div>
        )}

        <p className="text-xs text-[#5E5F5C] border-t border-[#E8E6DC] pt-3">
          Wellness metrics only — not a medical diagnosis or treatment plan. Consult a qualified clinician for medical concerns.
        </p>
      </section>
    </div>
  )
}

function KpiPod({
  label,
  value,
  subtext,
  icon,
  accent,
}: {
  label: string
  value: string
  subtext: string
  icon: string
  accent: 'primary' | 'secondary' | 'tertiary'
}) {
  const badgeStyle =
    accent === 'primary'
      ? 'bg-[#E3DACC] text-[#9E472A]'
      : accent === 'secondary'
      ? 'bg-[#E8F2EC] text-[#2D6A4F]'
      : 'bg-[#E6ECF2] text-[#1D3557]'

  return (
    <article className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#5E5F5C] font-medium">
          {label}
        </span>
        <span className={`w-9 h-9 rounded-[4px] flex items-center justify-center shrink-0 ${badgeStyle}`}>
          <span className="material-symbols-outlined text-lg" aria-hidden="true">{icon}</span>
        </span>
      </div>
      <p className="font-display text-2xl sm:text-3xl font-semibold text-[#141413]">{value}</p>
      <p className="text-xs text-[#5E5F5C] border-t border-[#E8E6DC] pt-2">
        {subtext}
      </p>
    </article>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC] p-3">
      <p className="font-mono text-[11px] text-[#5E5F5C] uppercase">{label}</p>
      <p className="font-mono text-lg font-semibold text-[#141413] mt-0.5">{value}</p>
    </div>
  )
}
