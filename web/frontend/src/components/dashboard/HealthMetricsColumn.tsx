import { Link } from 'react-router-dom'

interface HealthMetricsColumnProps {
  caloriesConsumed: number
  caloriesGoal: number
  dateLabel?: string
  waterMl?: number
  waterGoalMl?: number
  wearable?: {
    resting_heart_rate?: number | null
    avg_heart_rate?: number | null
    max_heart_rate?: number | null
    hrv_ms?: number | null
    sleep_hours?: number | null
    recovery_score?: number | null
  } | null
  fatigueLevel?: string | null
  wearableDisclaimer?: string | null
}

export function HealthMetricsColumn({
  caloriesConsumed,
  caloriesGoal,
  dateLabel,
  waterMl = 0,
  waterGoalMl = 3000,
  wearable,
  fatigueLevel,
  wearableDisclaimer,
}: HealthMetricsColumnProps) {
  const safeGoal = Math.max(1, caloriesGoal)
  const calRatio = Math.min(1, Math.max(0, caloriesConsumed / safeGoal))

  // Semi-circle gauge arc length (radius 38 -> pi*38 ≈ 119.38)
  const semiRadius = 38
  const semiCircumference = Math.PI * semiRadius
  const semiOffset = semiCircumference * (1 - calRatio)

  const restingHr = wearable?.resting_heart_rate ?? wearable?.avg_heart_rate ?? null
  const maxHr = wearable?.max_heart_rate ?? null
  const hrvMs = wearable?.hrv_ms != null ? Math.round(wearable.hrv_ms) : null
  const hasHeartData = restingHr != null || maxHr != null || hrvMs != null

  const recoveryScore = wearable?.recovery_score ?? null
  const sleepHours = wearable?.sleep_hours ?? null
  const recoveryPct = recoveryScore != null ? Math.min(100, Math.max(0, recoveryScore)) : 0
  const ringCircumference = 2 * Math.PI * 26
  const ringOffset = ringCircumference * (1 - recoveryPct / 100)

  return (
    <aside aria-label="Health and readiness metrics" className="h-full flex flex-col justify-between gap-4">
      {/* 1. Calories Gauge Card */}
      <Link
        to="/nutrition"
        className="flex-1 rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] hover:border-[#D97850] text-[#171717] p-5 flex items-center justify-between gap-4 transition-colors"
      >
        <div className="space-y-1 min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#171717]">Calories</h2>
          <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">
            Consumed{dateLabel ? ` · ${dateLabel}` : ''}
          </p>
          <p className="text-2xl font-bold tabular-nums leading-tight text-[#171717]">
            {Math.round(caloriesConsumed).toLocaleString()} <span className="text-sm font-medium text-[#68645F]">kcal</span>
          </p>
          <p className="font-mono text-[11.5px] font-medium text-[#68645F] tabular-nums pt-0.5">
            Goal {caloriesGoal.toLocaleString()} kcal
          </p>
        </div>

        {/* Semi-circular arc gauge SVG */}
        <div className="relative w-28 h-20 shrink-0 flex flex-col items-center justify-end">
          <svg viewBox="0 0 100 58" className="w-28 h-16 overflow-visible" aria-hidden="true">
            <path
              d="M 12 50 A 38 38 0 0 1 88 50"
              fill="none"
              stroke="#DED9D0"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d="M 12 50 A 38 38 0 0 1 88 50"
              fill="none"
              stroke="#D97850"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={semiCircumference}
              strokeDashoffset={semiOffset}
            />
          </svg>
          <span
            className="material-symbols-outlined text-lg text-[#171717] -mt-5"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            local_fire_department
          </span>
        </div>
      </Link>

      {/* 2. Heart Rate & HRV Card */}
      <Link
        to="/wearables"
        className="flex-1 rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] hover:border-[#D97850] text-[#171717] p-5 flex items-center justify-between gap-4 transition-colors"
      >
        <div className="space-y-1 min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#171717]">Heart Rate</h2>
          {hasHeartData ? (
            <>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">Resting / Avg</p>
                <p className="text-xl font-bold tabular-nums text-[#171717]">
                  {restingHr != null ? `${restingHr} bpm` : '—'}
                </p>
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">
                  {maxHr != null ? 'Max HR' : 'HRV Baseline'}
                </p>
                <p className="text-base font-bold tabular-nums text-[#68645F]">
                  {maxHr != null ? `${maxHr} bpm` : hrvMs != null ? `${hrvMs} ms` : '—'}
                </p>
              </div>
            </>
          ) : (
            <div className="pt-1 space-y-1">
              <p className="text-lg font-bold text-[#171717]">Unavailable</p>
              <p className="text-[12px] text-[#68645F] leading-snug">
                No HR synced. Log reading in Wearables →
              </p>
            </div>
          )}
        </div>

        {/* Smooth ECG Waveform SVG */}
        <svg viewBox="0 0 112 56" className="w-28 h-14 shrink-0" aria-hidden="true">
          {hasHeartData ? (
            <path
              d="M2 32 L18 32 L24 22 L30 42 L36 12 L42 46 L48 28 L56 32 L70 32 L76 20 L82 40 L88 15 L94 42 L100 32 L110 32"
              fill="none"
              stroke="#2F4858"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <line
              x1="4"
              y1="30"
              x2="108"
              y2="30"
              stroke="#DED9D0"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
          )}
        </svg>
      </Link>

      {/* 3. Recovery, Sleep & Hydration Card */}
      <Link
        to="/wearables"
        className="flex-1 rounded-[6px] bg-[#EBE6DC] border border-[#DED9D0] hover:border-[#D97850] text-[#171717] p-5 flex flex-col justify-between gap-3 transition-colors"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-semibold tracking-tight text-[#171717]">Readiness</h2>
              {fatigueLevel && (
                <span className="px-2 py-0.5 rounded-[2px] bg-[#F8F6F0] border border-[#DED9D0] font-mono text-[10px] font-semibold uppercase text-[#171717]">
                  {fatigueLevel}
                </span>
              )}
            </div>
            {recoveryScore != null ? (
              <>
                <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">Recovery Score</p>
                <p className="text-2xl font-bold tabular-nums leading-tight text-[#171717]">
                  {recoveryScore}%
                </p>
                <p className="text-[12px] font-medium text-[#68645F] tabular-nums">
                  {sleepHours != null ? `Sleep ${sleepHours}h logged` : 'Sleep not logged'}
                </p>
              </>
            ) : (
              <div className="pt-0.5">
                <p className="text-lg font-bold text-[#171717]">Not synced</p>
                <p className="text-[12px] text-[#68645F]">
                  Add sleep &amp; HRV in Wearables →
                </p>
              </div>
            )}
          </div>

          {/* Circular Readiness Donut Gauge */}
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#DED9D0"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#2F5D4A"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className="material-symbols-outlined text-base text-[#171717]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                vital_signs
              </span>
            </div>
          </div>
        </div>

        {/* Live Water Intake Status Strip */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DED9D0] text-[11.5px]">
          <span className="inline-flex items-center gap-1 font-medium text-[#68645F]">
            <span className="material-symbols-outlined text-sm text-[#2F4858]" aria-hidden="true">
              water_drop
            </span>
            Water intake
          </span>
          <span className="font-mono font-semibold tabular-nums text-[#171717]">
            {waterMl > 0
              ? `${(waterMl / 1000).toFixed(1)} / ${(Math.max(500, waterGoalMl) / 1000).toFixed(1)} L`
              : `0.0 / ${(Math.max(500, waterGoalMl) / 1000).toFixed(1)} L`}
          </span>
        </div>

        {wearableDisclaimer && (
          <p className="text-[10.5px] leading-snug text-[#68645F]">
            {wearableDisclaimer}
          </p>
        )}
      </Link>
    </aside>
  )
}
