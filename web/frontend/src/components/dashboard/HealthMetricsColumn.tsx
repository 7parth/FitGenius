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
      {/* 1. Pastel Sky-Blue Calories Gauge Card */}
      <Link
        to="/nutrition"
        className="flex-1 rounded-[24px] bg-gradient-to-br from-[#C4E7FF] via-[#A9DAFC] to-[#8BCBF7] text-[#111622] p-5 shadow-[0_14px_34px_rgba(141,203,247,0.16)] flex items-center justify-between gap-4 hover:brightness-[1.02] transition-all"
      >
        <div className="space-y-1 min-w-0">
          <h2 className="font-display text-lg font-bold tracking-tight">Calories</h2>
          <p className="text-[12px] font-medium text-[#111622]/70">
            Consumed{dateLabel ? ` · ${dateLabel}` : ''}
          </p>
          <p className="font-display text-2xl font-extrabold tabular-nums leading-tight">
            {Math.round(caloriesConsumed).toLocaleString()} <span className="text-sm font-semibold">kcal</span>
          </p>
          <p className="text-[12px] font-semibold text-[#111622]/80 tabular-nums pt-0.5">
            Goal {caloriesGoal.toLocaleString()} kcal
          </p>
        </div>

        {/* Semi-circular arc gauge SVG */}
        <div className="relative w-28 h-20 shrink-0 flex flex-col items-center justify-end">
          <svg viewBox="0 0 100 58" className="w-28 h-16 overflow-visible" aria-hidden="true">
            <path
              d="M 12 50 A 38 38 0 0 1 88 50"
              fill="none"
              stroke="rgba(17, 22, 34, 0.14)"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M 12 50 A 38 38 0 0 1 88 50"
              fill="none"
              stroke="#111622"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={semiCircumference}
              strokeDashoffset={semiOffset}
            />
          </svg>
          <span
            className="material-symbols-outlined text-lg text-[#111622] -mt-5"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            local_fire_department
          </span>
        </div>
      </Link>

      {/* 2. Pastel Rose-Pink Heart Rate & HRV Card */}
      <Link
        to="/wearables"
        className="flex-1 rounded-[24px] bg-gradient-to-br from-[#FBD1DC] via-[#F6C0CE] to-[#EEACBE] text-[#17141D] p-5 shadow-[0_14px_34px_rgba(246,192,206,0.14)] flex items-center justify-between gap-4 hover:brightness-[1.02] transition-all"
      >
        <div className="space-y-1 min-w-0">
          <h2 className="font-display text-lg font-bold tracking-tight">Heart Rate</h2>
          {hasHeartData ? (
            <>
              <div>
                <p className="text-[11.5px] font-medium text-[#17141D]/70">Resting / Avg</p>
                <p className="font-display text-xl font-extrabold tabular-nums">
                  {restingHr != null ? `${restingHr} bpm` : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] font-medium text-[#17141D]/70">
                  {maxHr != null ? 'Max HR' : 'HRV Baseline'}
                </p>
                <p className="font-display text-base font-bold tabular-nums">
                  {maxHr != null ? `${maxHr} bpm` : hrvMs != null ? `${hrvMs} ms` : '—'}
                </p>
              </div>
            </>
          ) : (
            <div className="pt-1 space-y-1">
              <p className="font-display text-lg font-bold">Unavailable</p>
              <p className="text-[12px] text-[#17141D]/75 leading-snug">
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
              stroke="#17141D"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <line
              x1="4"
              y1="30"
              x2="108"
              y2="30"
              stroke="#17141D"
              strokeOpacity="0.4"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
          )}
        </svg>
      </Link>

      {/* 3. Pastel Warm Apricot/Sand Recovery, Sleep & Hydration Card */}
      <Link
        to="/wearables"
        className="flex-1 rounded-[24px] bg-gradient-to-br from-[#FAE2C4] via-[#F5D2A7] to-[#ECC08D] text-[#181512] p-5 shadow-[0_14px_34px_rgba(245,210,167,0.14)] flex flex-col justify-between gap-3 hover:brightness-[1.02] transition-all"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-tight">Readiness</h2>
              {fatigueLevel && (
                <span className="px-2 py-0.5 rounded-full bg-[#181512]/12 text-[10.5px] font-bold uppercase">
                  {fatigueLevel}
                </span>
              )}
            </div>
            {recoveryScore != null ? (
              <>
                <p className="text-[12px] font-medium text-[#181512]/70">Recovery Score</p>
                <p className="font-display text-2xl font-extrabold tabular-nums leading-tight">
                  {recoveryScore}%
                </p>
                <p className="text-[12px] font-semibold text-[#181512]/80 tabular-nums">
                  {sleepHours != null ? `Sleep ${sleepHours}h logged` : 'Sleep not logged'}
                </p>
              </>
            ) : (
              <div className="pt-0.5">
                <p className="font-display text-lg font-bold">Not synced</p>
                <p className="text-[12px] text-[#181512]/75">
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
                stroke="rgba(24, 21, 18, 0.16)"
                strokeWidth="7"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#181512"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className="material-symbols-outlined text-base text-[#181512]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                vital_signs
              </span>
            </div>
          </div>
        </div>

        {/* Live Water Intake Status Strip */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#181512]/12 text-[11.5px]">
          <span className="inline-flex items-center gap-1 font-semibold">
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              water_drop
            </span>
            Water intake
          </span>
          <span className="font-semibold tabular-nums text-[#181512]">
            {waterMl > 0
              ? `${(waterMl / 1000).toFixed(1)} / ${(Math.max(500, waterGoalMl) / 1000).toFixed(1)} L`
              : `0.0 / ${(Math.max(500, waterGoalMl) / 1000).toFixed(1)} L`}
          </span>
        </div>

        {wearableDisclaimer && (
          <p className="text-[10.5px] leading-snug text-[#181512]/65">
            {wearableDisclaimer}
          </p>
        )}
      </Link>
    </aside>
  )
}
