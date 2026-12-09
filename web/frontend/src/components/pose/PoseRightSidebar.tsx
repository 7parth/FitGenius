import {
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Layers,
  Lightbulb,
  ShieldCheck,
} from 'lucide-react'
import type { FormStatus, SetSummary } from '@/lib/pose'

export interface PoseHistoryItem {
  session_exercise_id: string
  exercise_name: string
  set_number: number
  pose_score: number
  recorded_at: string
}

export interface GamificationSummary {
  level?: number
  total_points?: number
  points_to_next_level?: number
  current_streak_days?: number
}

interface PoseRightSidebarProps {
  score: number
  cameraActive: boolean
  effectiveStatus: FormStatus
  effectiveDetail: string
  reps: number
  setNumber: number
  setSummary: SetSummary
  gamification: GamificationSummary | null
  history: PoseHistoryItem[]
  cameraAngleText: string
}

export function PoseRightSidebar({
  score,
  cameraActive,
  effectiveStatus,
  effectiveDetail,
  reps,
  setNumber,
  setSummary,
  gamification,
  history,
  cameraAngleText,
}: PoseRightSidebarProps) {
  const safeScore = Math.min(100, Math.max(0, Math.round(score)))

  // Semi-circle gauge arc (radius 36)
  const semiRadius = 36
  const semiCircumference = Math.PI * semiRadius
  const semiOffset = semiCircumference * (1 - safeScore / 100)

  const formSubtitle = !cameraActive
    ? 'Start camera to score'
    : effectiveStatus === 'GOOD'
    ? 'Great form!'
    : effectiveStatus === 'FIX'
    ? effectiveDetail
    : effectiveDetail

  const cleanRepPct =
    reps > 0 ? Math.min(100, Math.round((setSummary.goodReps / reps) * 100)) : 0

  // Real Training Progress (gamification if available, otherwise real current-set metrics)
  const hasGamification = typeof gamification?.level === 'number'
  const totalPoints = gamification?.total_points ?? 0
  const pointsToNext = gamification?.points_to_next_level ?? 0
  const xpPct = hasGamification
    ? Math.min(100, Math.round((totalPoints / Math.max(1, totalPoints + pointsToNext)) * 100))
    : cleanRepPct
  const remainingPct = Math.max(0, 100 - xpPct)

  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - xpPct / 100)

  return (
    <aside aria-label="Session metrics and pose history" className="flex flex-col gap-4">
      {/* 1. Pastel Sky-Blue Form Score Card */}
      <article className="rounded-[20px] bg-gradient-to-br from-[#A8DFF5] to-[#75BDF4] p-5 text-[#111622] shadow-[0_14px_30px_rgba(131,207,255,0.16)] flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#111622]/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#111622]" aria-hidden="true" />
            </span>
            <h2 className="font-display text-sm font-semibold">Form Score</h2>
          </div>

          <p className="font-display text-[32px] font-bold leading-tight tabular-nums pt-0.5">
            {safeScore}%
          </p>
          <p className="text-xs font-medium text-[#111622]/80 truncate">{formSubtitle}</p>
        </div>

        <div className="relative w-24 h-16 shrink-0 flex flex-col items-center justify-end">
          <svg viewBox="0 0 96 56" className="w-24 h-14 overflow-visible" aria-hidden="true">
            <path
              d="M 12 48 A 36 36 0 0 1 84 48"
              fill="none"
              stroke="rgba(17, 22, 34, 0.16)"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d="M 12 48 A 36 36 0 0 1 84 48"
              fill="none"
              stroke="#111622"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={semiCircumference}
              strokeDashoffset={semiOffset}
              className="transition-all duration-300"
            />
          </svg>
          <Flame className="w-4 h-4 text-[#111622] fill-[#111622] -mt-5" aria-hidden="true" />
        </div>
      </article>

      {/* 2. Pastel Rose-Pink Reps Card */}
      <article className="rounded-[20px] bg-gradient-to-br from-[#F8C5CF] to-[#F2A1B7] p-5 text-[#181216] shadow-[0_14px_30px_rgba(245,169,188,0.14)] flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#181216]/10 flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4 text-[#181216]" aria-hidden="true" />
            </span>
            <h2 className="font-display text-sm font-semibold">Reps (Set {setNumber})</h2>
          </div>

          <p className="font-display text-[32px] font-bold leading-tight tabular-nums pt-0.5">
            {reps}
            <span className="text-sm font-semibold text-[#181216]/75 ml-1.5">
              {reps === 1 ? 'rep' : 'reps'}
            </span>
          </p>
          <p className="text-xs font-medium text-[#181216]/75 tabular-nums">
            {reps > 0 ? `${setSummary.goodReps} good · ${setSummary.faultyReps} fix` : 'Complete full reps to count'}
          </p>
        </div>

        <div className="w-24 shrink-0 space-y-1.5 text-right">
          <span className="text-[11px] font-semibold text-[#181216]/75 tabular-nums">
            {cleanRepPct}% good
          </span>
          <div className="h-2.5 w-full rounded-full bg-[#181216]/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#181216] transition-all duration-300"
              style={{ width: `${cleanRepPct}%` }}
            />
          </div>
        </div>
      </article>

      {/* 3. Pastel Peach Training / Session Progress Card */}
      <article className="rounded-[20px] bg-gradient-to-br from-[#FFD1AC] to-[#F5A28F] p-5 text-[#1A130F] shadow-[0_14px_30px_rgba(246,170,145,0.14)] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="rgba(26, 19, 15, 0.16)"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="#1A130F"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300"
              />
            </svg>
            <span className="absolute font-display text-sm font-bold tabular-nums">
              {xpPct}%
            </span>
          </div>

          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 shrink-0 text-[#1A130F]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold truncate">
                {hasGamification ? 'Training Progress' : 'Session Progress'}
              </h2>
            </div>

            {hasGamification ? (
              <>
                <p className="text-xs font-semibold text-[#1A130F]">
                  Level {gamification.level} &middot; Next: Level {(gamification.level ?? 1) + 1}
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-1.5 rounded-full bg-[#1A130F]/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1A130F]"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold tabular-nums">
                    {remainingPct}% left
                  </span>
                </div>
                <p className="text-[11px] text-[#1A130F]/75 tabular-nums">
                  {pointsToNext.toLocaleString()} XP to milestone
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-[#1A130F]">
                  Set {setNumber} active
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-1.5 rounded-full bg-[#1A130F]/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1A130F]"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold tabular-nums">
                    {reps > 0 ? `${setSummary.goodReps}/${reps} clean` : 'Ready'}
                  </span>
                </div>
                <p className="text-[11px] text-[#1A130F]/75">
                  {history.length} saved {history.length === 1 ? 'set' : 'sets'} logged
                </p>
              </>
            )}
          </div>
        </div>
      </article>

      {/* 4. Recent Pose Sets */}
      <section
        aria-label="Recent Pose Sets"
        className="rounded-[20px] border border-white/[0.08] bg-[#1B1D22] p-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-[#83CFFF]/15 text-[#83CFFF] flex items-center justify-center">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
            Recent Pose Sets
          </h2>
        </div>

        {history.length > 0 ? (
          <ul className="mt-3.5 divide-y divide-white/[0.06]">
            {history.slice(0, 5).map((item) => {
              const roundedScore = Math.round(item.pose_score)
              const scoreClass =
                roundedScore >= 80
                  ? 'text-[#4ADE80]'
                  : roundedScore >= 60
                  ? 'text-[#FBBF24]'
                  : 'text-[#F87171]'

              return (
                <li
                  key={`${item.session_exercise_id}-${item.set_number}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#F5F5F7] truncate">
                      {item.exercise_name} &mdash; Set {item.set_number}
                    </p>
                    {item.recorded_at && (
                      <small className="block text-xs text-[#71717A] mt-0.5">
                        {new Date(item.recorded_at).toLocaleDateString()}
                      </small>
                    )}
                  </div>
                  <strong className={`font-display text-sm font-bold tabular-nums shrink-0 ${scoreClass}`}>
                    {roundedScore}%
                  </strong>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-[#A1A1AA]">
            Saved sets will appear here.
          </p>
        )}
      </section>

      {/* 5. Tracking Tips */}
      <section
        aria-label="Tracking Tips"
        className="rounded-[20px] border border-white/[0.08] bg-[#1B1D22] p-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-[#FBBF24]/15 text-[#FBBF24] flex items-center justify-center">
            <Lightbulb className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
            Tracking Tips
          </h2>
        </div>

        <ul className="mt-3.5 space-y-2.5 text-xs text-[#A1A1AA]">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            <span>Place the camera far enough away to keep your full body visible.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            <span>Use a well-lit space and keep the camera steady on a flat surface.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            <span>{cameraAngleText}.</span>
          </li>
        </ul>
      </section>
    </aside>
  )
}
