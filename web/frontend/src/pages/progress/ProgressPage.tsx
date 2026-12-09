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
    <div className="space-y-6 pb-12">
      {/* Header + Period Switcher + Export */}
      <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <p className="text-label-sm uppercase tracking-wider text-primary font-semibold">
            Training Analytics &amp; Recovery
          </p>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface mt-1">
            Progress &amp; Telemetry
          </h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Track workload progression, personal records, training consistency, and wearable recovery signals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-surface-container-low border border-outline-variant/30">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-label-sm uppercase font-semibold transition-all ${
                  period === p
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => queries.forEach(query => void query.refetch())}
            className="rounded-xl px-3 py-2 text-sm text-primary hover:bg-surface-container-high disabled:text-on-surface-variant"
          >
            {refreshing ? 'Updating…' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={chartData.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/35 text-on-surface text-label-lg font-medium disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-base text-primary" aria-hidden="true">
              download
            </span>
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {loadFailed && <p role="alert" className="text-sm text-on-error">Some progress data could not be loaded. Use Refresh to try again.</p>}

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
          subtext={`${summary?.sessions_this_week ?? 0} sessions this week`}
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
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Workload &amp; Volume Trends
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Persisted session metrics across the selected {period} window
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-surface-container p-1 rounded-xl border border-outline-variant/25">
            {METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetric(m.key)}
                className={`px-3 py-1.5 rounded-lg text-label-sm font-medium transition-all ${
                  metric === m.key
                    ? 'bg-primary text-on-primary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          {historyLoading ? (
            <div className="h-full flex items-center justify-center"><LoadingSpinner /></div>
          ) : chartData.length === 0 ? (
            <div className="h-full rounded-xl bg-surface-container border border-dashed border-outline-variant/40 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-title-md text-on-surface">No workout data recorded in this period</p>
              <p className="text-body-sm text-on-surface-variant">
                Complete a workout session to chart your {metric} trends here.
              </p>
              <Link
                to="/workout/recommend"
                className="px-4 py-2 rounded-xl bg-primary text-on-primary font-semibold text-label-lg"
              >
                Start a Workout
              </Link>
            </div>
          ) : metric === 'sessions' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262a33" />
                <XAxis dataKey="date" stroke="#849495" fontSize={11} tickLine={false} />
                <YAxis stroke="#849495" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1c2028',
                    borderColor: '#3b494b',
                    borderRadius: '12px',
                    color: '#dfe2ee',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" fill="#4edea3" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="progressMetricGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00f0ff" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#00f0ff" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#262a33" />
                <XAxis dataKey="date" stroke="#849495" fontSize={11} tickLine={false} />
                <YAxis stroke="#849495" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1c2028',
                    borderColor: '#3b494b',
                    borderRadius: '12px',
                    color: '#dfe2ee',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#00f0ff"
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
        <section className="lg:col-span-6 rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Personal Records</h2>
              <p className="text-body-sm text-on-surface-variant">
                Heaviest logged working weights across exercises
              </p>
            </div>
            <span className="material-symbols-outlined text-2xl text-warning" aria-hidden="true">
              emoji_events
            </span>
          </div>

          {recordsLoading ? (
            <div className="py-10 flex justify-center"><LoadingSpinner /></div>
          ) : records.length === 0 ? (
            <div className="rounded-xl bg-surface-container border border-dashed border-outline-variant/40 p-6 text-center text-body-sm text-on-surface-variant">
              Complete weighted sets during workouts to record your personal bests.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
              {records.slice(0, 6).map((pr) => (
                <article
                  key={pr.exercise_id}
                  className="rounded-xl bg-surface-container border border-outline-variant/25 p-4 space-y-1.5"
                >
                  <p className="text-title-md text-on-surface truncate">{pr.exercise_name}</p>
                  <p className="font-display text-headline-md text-primary font-bold">
                    {pr.record_weight_kg != null ? `${pr.record_weight_kg} kg` : 'Bodyweight'}
                    {pr.record_reps != null ? ` × ${pr.record_reps}` : ''}
                  </p>
                  <p className="text-label-sm text-on-surface-variant">
                    {pr.achieved_at ? new Date(pr.achieved_at).toLocaleDateString() : 'Logged PR'}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Activity Consistency Heatmap (6 cols) */}
        <section className="lg:col-span-6 rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Activity Consistency
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                12-week workout cadence ({currentYear})
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
              <span>Less</span>
              <span className="w-3 h-3 rounded-sm bg-surface-container-high" />
              <span className="w-3 h-3 rounded-sm bg-secondary/35" />
              <span className="w-3 h-3 rounded-sm bg-secondary/70" />
              <span className="w-3 h-3 rounded-sm bg-primary" />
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
                  ? 'bg-surface-container-high border-outline-variant/20'
                  : day.intensity === 1
                  ? 'bg-secondary/40 border-secondary/30'
                  : day.intensity === 2
                  ? 'bg-secondary/75 border-secondary/60'
                  : 'bg-primary border-primary shadow-[0_0_8px_rgba(0,240,255,0.35)]'
              return (
                <div
                  key={day.iso}
                  title={`${day.iso}: ${day.count} workout(s)`}
                  className={`aspect-square rounded-sm border ${colorClass}`}
                />
              )
            })}
          </div>
          <p className="text-body-sm text-on-surface-variant">
            {heatmapDays.filter((d) => d.count > 0).length} active days in the past 12 weeks.
          </p>
        </section>
      </div>

      {/* Wearable Recovery Summary & 7-Day Sleep/HRV Chart */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-headline-md text-on-surface">
                Wearable Recovery Summary
              </h2>
              {fatigueLevel && (
                <span className={`px-2.5 py-0.5 rounded-full border text-label-sm font-semibold ${fatigueStyles}`}>
                  {fatigueLevel}
                </span>
              )}
            </div>
            <p className="text-body-sm text-on-surface-variant">
              {fatigue?.recommendation_note ||
                'Connect or log recovery telemetry in Wearables to unlock Sleep and HRV trends.'}
            </p>
          </div>
          <Link
            to="/wearables"
            className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/30 text-primary text-label-lg font-medium"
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#262a33" />
                  <XAxis dataKey="date" stroke="#849495" fontSize={11} tickLine={false} />
                  <YAxis stroke="#849495" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1c2028',
                      borderColor: '#3b494b',
                      borderRadius: '12px',
                      color: '#dfe2ee',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="hrv" name="HRV (ms)" stroke="#00f0ff" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="sleep" name="Sleep (hrs)" stroke="#4edea3" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-surface-container border border-dashed border-outline-variant/40 p-5 text-body-sm text-on-surface-variant">
            No wearable readings logged yet. Visit the <Link to="/wearables" className="text-primary underline">Wearables</Link> page to add a reading.
          </div>
        )}

        <p className="text-label-sm text-on-surface-variant border-t border-outline-variant/20 pt-3">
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
      ? 'bg-primary-container text-on-primary-container'
      : accent === 'secondary'
      ? 'bg-secondary-container text-on-secondary-container'
      : 'bg-tertiary-container text-on-tertiary-container'

  return (
    <article className="rounded-2xl bg-surface-container-low border border-outline-variant/25 p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-medium">
          {label}
        </span>
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${badgeStyle}`}>
          <span className="material-symbols-outlined text-lg" aria-hidden="true">{icon}</span>
        </span>
      </div>
      <p className="font-display text-stat-xl text-on-surface">{value}</p>
      <p className="text-body-sm text-on-surface-variant border-t border-outline-variant/20 pt-2">
        {subtext}
      </p>
    </article>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-container border border-outline-variant/20 p-3">
      <p className="text-label-sm text-on-surface-variant uppercase">{label}</p>
      <p className="font-display text-title-lg text-on-surface mt-0.5">{value}</p>
    </div>
  )
}
