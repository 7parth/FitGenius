import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { api, getErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'

interface WearableRow {
  id: string
  recorded_at: string
  source: string
  steps?: number | null
  active_calories?: number | null
  resting_heart_rate?: number | null
  hrv_ms?: number | null
  sleep_hours?: number | null
  sleep_quality_score?: number | null
  recovery_score?: number | null
  fatigue_level?: string | null
}

export default function WearablePage() {
  const qc = useQueryClient()
  const [showManualForm, setShowManualForm] = useState(true)

  const { data: fatigue } = useQuery({
    queryKey: ['fatigue'],
    queryFn: () => api.get('/wearables/fatigue').then((r) => r.data).catch(() => null),
    refetchInterval: 5 * 60_000,
  })

  const { data: history = [], isLoading: historyLoading } = useQuery<WearableRow[]>({
    queryKey: ['wearable-data'],
    queryFn: () => api.get('/wearables/data').then((r) => r.data),
  })

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      source: 'manual',
      recorded_at: new Date().toISOString().slice(0, 16),
      steps: '',
      active_calories: '',
      resting_heart_rate: '',
      hrv_ms: '',
      sleep_hours: '',
      sleep_quality_score: '',
      recovery_score: '',
    },
  })

  const submitMutation = useMutation({
    mutationFn: (data: Record<string, string>) => {
      const payload: Record<string, unknown> = {
        source: data.source || 'manual',
        recorded_at: data.recorded_at
          ? new Date(data.recorded_at).toISOString()
          : new Date().toISOString(),
      }
      if (data.steps) payload.steps = parseInt(data.steps, 10)
      if (data.active_calories) payload.active_calories = parseFloat(data.active_calories)
      if (data.resting_heart_rate) payload.resting_heart_rate = parseInt(data.resting_heart_rate, 10)
      if (data.hrv_ms) payload.hrv_ms = parseFloat(data.hrv_ms)
      if (data.sleep_hours) payload.sleep_hours = parseFloat(data.sleep_hours)
      if (data.sleep_quality_score) payload.sleep_quality_score = parseInt(data.sleep_quality_score, 10)
      if (data.recovery_score) payload.recovery_score = parseInt(data.recovery_score, 10)
      return api.post('/wearables/data', payload).then((r) => r.data)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fatigue'] })
      qc.invalidateQueries({ queryKey: ['wearable-data'] })
      qc.invalidateQueries({ queryKey: ['wearable-fatigue'] })
      reset({
        source: 'manual',
        recorded_at: new Date().toISOString().slice(0, 16),
        steps: '',
        active_calories: '',
        resting_heart_rate: '',
        hrv_ms: '',
        sleep_hours: '',
        sleep_quality_score: '',
        recovery_score: '',
      })
      toast.success('Wearable reading saved.')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const latest: WearableRow | undefined = history[0]
  const fatigueLevel = fatigue?.fatigue_level as string | undefined
  const fatigueBannerClass =
    fatigueLevel === 'RECOVERY'
      ? 'bg-error-container text-on-error-container border-on-error/30'
      : fatigueLevel === 'REDUCED'
      ? 'bg-warning-container text-on-warning-container border-warning/30'
      : 'bg-secondary-container text-on-secondary-container border-secondary/30'

  const chartSeries = [...history]
    .slice(0, 7)
    .reverse()
    .map((row) => ({
      date: row.recorded_at ? row.recorded_at.slice(5, 10) : '',
      hrv: row.hrv_ms != null ? Math.round(Number(row.hrv_ms)) : null,
      sleep: row.sleep_hours != null ? Number(row.sleep_hours) : null,
    }))

  const exportCsv = () => {
    const headers = 'recorded_at,source,resting_heart_rate,hrv_ms,sleep_hours,sleep_quality_score,recovery_score\n'
    const rows = history
      .map(
        (h) =>
          `${h.recorded_at},${h.source},${h.resting_heart_rate ?? ''},${h.hrv_ms ?? ''},${
            h.sleep_hours ?? ''
          },${h.sleep_quality_score ?? ''},${h.recovery_score ?? ''}`,
      )
      .join('\n')
    const blob = new Blob([headers + rows], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fitgenius-wearables-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#9E472A] font-medium">
            Recovery &amp; Telemetry
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] mt-1">
            Wearables &amp; Recovery
          </h1>
          <p className="text-sm text-[#464742] mt-1">
            Log sleep, resting heart rate, HRV, and recovery scores to tailor your daily workout load.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={exportCsv}
            disabled={history.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[2px] bg-[#FDF8F7] hover:bg-[#E3DACC] border border-[#C7C7C0] text-[#141413] text-sm font-medium disabled:opacity-40 transition-colors"
          >
            <span className="material-symbols-outlined text-base text-[#9E472A]" aria-hidden="true">
              download
            </span>
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] font-medium text-sm transition-colors"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              {showManualForm ? 'expand_less' : 'add'}
            </span>
            <span>{showManualForm ? 'Hide Entry Form' : '+ Log Telemetry'}</span>
          </button>
        </div>
      </header>

      {/* Main Bento Grid: Recovery Overview + Manual Telemetry Entry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Status Banner + KPIs + 7-Day Sleep/HRV Chart (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Status Banner Card */}
          <section className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#141413]">
                Current Recovery Classification
              </h2>
              {fatigueLevel ? (
                <span className={`px-3 py-1 rounded-[4px] border font-mono text-xs font-medium uppercase ${fatigueBannerClass}`}>
                  {fatigueLevel}
                </span>
              ) : (
                <span className="px-3 py-1 rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC] font-mono text-xs text-[#5E5F5C]">
                  Awaiting reading
                </span>
              )}
            </div>

            <p className="text-sm text-[#464742] leading-relaxed">
              {fatigue?.recommendation_note ||
                (latest
                  ? 'Recent reading saved. Continue logging daily telemetry to calibrate baseline trends.'
                  : 'No wearable readings logged yet. Submit your sleep, resting heart rate, or HRV below to get started.')}
            </p>

            {/* Latest 4 KPI Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 tabular-nums">
              <MetricBox
                label="Recovery"
                value={latest?.recovery_score != null ? `${latest.recovery_score}%` : '—'}
                accent="text-[#2D6A4F]"
              />
              <MetricBox
                label="Resting HR"
                value={latest?.resting_heart_rate != null ? `${latest.resting_heart_rate} bpm` : '—'}
                accent="text-[#141413]"
              />
              <MetricBox
                label="HRV"
                value={latest?.hrv_ms != null ? `${Math.round(latest.hrv_ms)} ms` : '—'}
                accent="text-[#1D3557]"
              />
              <MetricBox
                label="Sleep"
                value={latest?.sleep_hours != null ? `${latest.sleep_hours} h` : '—'}
                accent="text-[#9E472A]"
              />
            </div>
          </section>

          {/* 7-Day Sleep & HRV Dual Line Chart */}
          <section className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#141413]">
                  7-Day Sleep &amp; HRV Trend
                </h2>
                <p className="text-xs text-[#5E5F5C]">
                  Plotted from your saved wearable telemetry entries
                </p>
              </div>
              <span className="font-mono text-xs text-[#5E5F5C] tabular-nums">
                {chartSeries.length} reading{chartSeries.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="h-56 w-full">
              {chartSeries.length === 0 ? (
                <div className="h-full rounded-[4px] bg-[#FDF8F7] border border-dashed border-[#C7C7C0] flex items-center justify-center text-sm text-[#5E5F5C] p-6 text-center">
                  No historical sleep or HRV readings to graph yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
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
                    <Line
                      type="monotone"
                      dataKey="hrv"
                      name="HRV (ms)"
                      stroke="#1D3557"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="sleep"
                      name="Sleep (hrs)"
                      stroke="#2D6A4F"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>

        {/* Right: Manual Telemetry Entry Form (5 cols) */}
        {showManualForm && (
          <section className="lg:col-span-5 rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#141413]">Manual Telemetry Entry</h2>
              <p className="text-xs text-[#5E5F5C]">
                Enter values from your watch, ring, or sleep tracker.
              </p>
            </div>

            <form
              onSubmit={handleSubmit((d) => submitMutation.mutate(d))}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="w-source" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    Source
                  </label>
                  <select
                    id="w-source"
                    {...register('source')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-sm focus:border-[#D97757] focus:outline-none"
                  >
                    <option value="manual">Manual Entry</option>
                    <option value="apple_watch">Apple Watch</option>
                    <option value="oura">Oura Ring</option>
                    <option value="whoop">Whoop</option>
                    <option value="garmin">Garmin</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="w-recorded" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    Recorded At
                  </label>
                  <input
                    id="w-recorded"
                    type="datetime-local"
                    {...register('recorded_at')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-xs focus:border-[#D97757] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="w-rhr" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    Resting HR (bpm)
                  </label>
                  <input
                    id="w-rhr"
                    type="number"
                    placeholder="56"
                    {...register('resting_heart_rate')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-sm focus:border-[#D97757] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="w-hrv" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    HRV (ms)
                  </label>
                  <input
                    id="w-hrv"
                    type="number"
                    step="0.1"
                    placeholder="68"
                    {...register('hrv_ms')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-sm focus:border-[#D97757] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="w-sleep" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    Sleep Hours
                  </label>
                  <input
                    id="w-sleep"
                    type="number"
                    step="0.1"
                    placeholder="7.5"
                    {...register('sleep_hours')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-sm focus:border-[#D97757] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="w-recovery" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    Recovery (0-100)
                  </label>
                  <input
                    id="w-recovery"
                    type="number"
                    min={0}
                    max={100}
                    placeholder="85"
                    {...register('recovery_score')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-sm focus:border-[#D97757] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="w-steps" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    Steps
                  </label>
                  <input
                    id="w-steps"
                    type="number"
                    placeholder="8500"
                    {...register('steps')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-sm focus:border-[#D97757] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="w-cal" className="block font-mono text-[11px] uppercase text-[#5E5F5C] mb-1">
                    Active Calories
                  </label>
                  <input
                    id="w-cal"
                    type="number"
                    placeholder="450"
                    {...register('active_calories')}
                    className="w-full px-3 py-2 rounded-[4px] bg-[#FDF8F7] text-[#1C1B1B] border border-[#C7C7C0] text-sm focus:border-[#D97757] focus:outline-none"
                  />
                </div>
              </div>

              {submitMutation.isError && (
                <p role="alert" className="text-xs text-[#BA1A1A]">
                  {getErrorMessage(submitMutation.error)}
                </p>
              )}

              <button
                type="submit"
                disabled={submitMutation.isPending}
                className="w-full py-2.5 px-4 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-[#FAF9F5] font-medium text-sm transition-colors disabled:opacity-60"
              >
                {submitMutation.isPending ? 'Saving reading…' : 'Save Wearable Reading'}
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Logged Telemetry History Table */}
      <section className="rounded-[6px] bg-[#F0EEE6] border border-[#E8E6DC] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#141413]">Telemetry History</h2>
          <span className="font-mono text-xs text-[#5E5F5C] tabular-nums">
            {history.length} saved entries
          </span>
        </div>

        {historyLoading ? (
          <div className="flex justify-center py-8"><LoadingSpinner /></div>
        ) : history.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5E5F5C] rounded-[4px] bg-[#FDF8F7] border border-dashed border-[#C7C7C0]">
            No wearable readings logged yet. Submit your first reading using the form above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums" aria-label="Wearable data history">
              <thead>
                <tr className="border-b border-[#E8E6DC] text-[#5E5F5C] font-mono text-xs uppercase">
                  <th className="p-3" scope="col">Recorded At</th>
                  <th className="p-3" scope="col">Source</th>
                  <th className="p-3 text-right" scope="col">Resting HR</th>
                  <th className="p-3 text-right" scope="col">HRV (ms)</th>
                  <th className="p-3 text-right" scope="col">Sleep</th>
                  <th className="p-3 text-right" scope="col">Recovery</th>
                  <th className="p-3 text-right" scope="col">Fatigue Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E6DC] text-sm">
                {history.slice(0, 20).map((row) => {
                  const statusClass =
                    row.fatigue_level === 'RECOVERY'
                      ? 'bg-[#FFDAD6] text-[#93000A]'
                      : row.fatigue_level === 'REDUCED'
                      ? 'bg-[#FEF3C7] text-[#78350F]'
                      : 'bg-[#E8F2EC] text-[#2D6A4F]'
                  return (
                    <tr key={row.id} className="hover:bg-[#FDF8F7] transition-colors">
                      <td className="p-3 text-[#141413] font-mono text-xs">{formatDate(row.recorded_at)}</td>
                      <td className="p-3 capitalize text-[#464742]">
                        {row.source.replace(/_/g, ' ')}
                      </td>
                      <td className="p-3 text-right font-mono text-[#141413]">
                        {row.resting_heart_rate != null ? `${row.resting_heart_rate} bpm` : '—'}
                      </td>
                      <td className="p-3 text-right font-mono text-[#1D3557]">
                        {row.hrv_ms != null ? `${Math.round(row.hrv_ms)} ms` : '—'}
                      </td>
                      <td className="p-3 text-right font-mono text-[#141413]">
                        {row.sleep_hours != null ? `${row.sleep_hours}h` : '—'}
                      </td>
                      <td className="p-3 text-right font-mono font-semibold text-[#2D6A4F]">
                        {row.recovery_score != null ? `${row.recovery_score}%` : '—'}
                      </td>
                      <td className="p-3 text-right">
                        <span className={`px-2.5 py-0.5 rounded-[4px] font-mono text-[11px] font-medium ${statusClass}`}>
                          {row.fatigue_level || 'NORMAL'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="text-xs text-[#5E5F5C] border-t border-[#E8E6DC] pt-3">
          Wellness metrics only — not a medical diagnosis or treatment plan. Consult a qualified health professional before making medical decisions.
        </p>
      </section>
    </div>
  )
}

function MetricBox({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-[4px] bg-[#FDF8F7] border border-[#E8E6DC] p-3.5">
      <p className="font-mono text-[11px] uppercase text-[#5E5F5C]">{label}</p>
      <p className={`font-mono text-lg font-semibold mt-0.5 ${accent}`}>{value}</p>
    </div>
  )
}
