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
import TopographyPattern from '@/components/brand/TopographyPattern'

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
      {/* 1. High-Contrast Ink Form Score Card */}
      <article className="relative overflow-hidden rounded-[6px] bg-[#191919] p-5 text-[#F8F6F0] border border-[#191919] flex items-center justify-between gap-4">
        <TopographyPattern tone="copper" opacity={0.14} />
        <div className="relative z-10 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-[4px] bg-[#F8F6F0]/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#D97850]" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-semibold">Form Score</h2>
          </div>

          <p className="font-display text-[32px] font-semibold leading-tight tabular-nums pt-0.5">
            {safeScore}%
          </p>
          <p className="text-xs text-[#DED9D0] truncate">{formSubtitle}</p>
        </div>

        <div className="relative z-10 w-24 h-16 shrink-0 flex flex-col items-center justify-end">
          <svg viewBox="0 0 96 56" className="w-24 h-14 overflow-visible" aria-hidden="true">
            <path
              d="M 12 48 A 36 36 0 0 1 84 48"
              fill="none"
              stroke="rgba(248, 246, 240, 0.16)"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d="M 12 48 A 36 36 0 0 1 84 48"
              fill="none"
              stroke="#D97850"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={semiCircumference}
              strokeDashoffset={semiOffset}
              className="transition-all duration-300"
            />
          </svg>
          <Flame className="w-4 h-4 text-[#D97850] -mt-5" aria-hidden="true" />
        </div>
      </article>

      {/* 2. Reps Card */}
      <article className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-5 text-[#171717] flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-[4px] bg-[#EBE6DC] flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4 text-[#171717]" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-semibold">Reps (Set {setNumber})</h2>
          </div>

          <p className="font-display text-[32px] font-semibold leading-tight tabular-nums pt-0.5">
            {reps}
            <span className="font-sans text-sm font-normal text-[#68645F] ml-1.5">
              {reps === 1 ? 'rep' : 'reps'}
            </span>
          </p>
          <p className="font-mono text-xs text-[#68645F] tabular-nums">
            {reps > 0 ? `${setSummary.goodReps} good · ${setSummary.faultyReps} fix` : 'Complete full reps to count'}
          </p>
        </div>

        <div className="w-24 shrink-0 space-y-1.5 text-right">
          <span className="font-mono text-[11px] font-medium text-[#68645F] tabular-nums">
            {cleanRepPct}% good
          </span>
          <div className="h-2.5 w-full rounded-[2px] bg-[#DED9D0] overflow-hidden">
            <div
              className="h-full rounded-[2px] bg-[#2F4858] transition-all duration-300"
              style={{ width: `${cleanRepPct}%` }}
            />
          </div>
        </div>
      </article>

      {/* 3. Training / Session Progress Card */}
      <article className="rounded-[6px] bg-[#EBE6DC] border border-[#DED9D0] p-5 text-[#171717] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="#F1EEE6"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="#191919"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300"
              />
            </svg>
            <span className="absolute font-display text-sm font-semibold tabular-nums">
              {xpPct}%
            </span>
          </div>

          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 shrink-0 text-[#BE603D]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold truncate">
                {hasGamification ? 'Training Progress' : 'Session Progress'}
              </h2>
            </div>

            {hasGamification ? (
              <>
                <p className="text-xs font-medium text-[#171717]">
                  Level {gamification.level} &middot; Next: Level {(gamification.level ?? 1) + 1}
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-1.5 rounded-[2px] bg-[#F8F6F0] overflow-hidden">
                    <div
                      className="h-full rounded-[2px] bg-[#191919]"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] font-medium tabular-nums">
                    {remainingPct}% left
                  </span>
                </div>
                <p className="font-mono text-[11px] text-[#68645F] tabular-nums">
                  {pointsToNext.toLocaleString()} XP to milestone
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-[#171717]">
                  Set {setNumber} active
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-1.5 rounded-[2px] bg-[#F8F6F0] overflow-hidden">
                    <div
                      className="h-full rounded-[2px] bg-[#191919]"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] font-medium tabular-nums">
                    {reps > 0 ? `${setSummary.goodReps}/${reps} clean` : 'Ready'}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-[#68645F]">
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
        className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-[4px] bg-[#EBE6DC] text-[#171717] flex items-center justify-center">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-semibold text-[#171717]">
            Recent Pose Sets
          </h2>
        </div>

        {history.length > 0 ? (
          <ul className="mt-3.5 divide-y divide-[#DED9D0]">
            {history.slice(0, 5).map((item) => {
              const roundedScore = Math.round(item.pose_score)
              const scoreClass =
                roundedScore >= 80
                  ? 'text-[#2F5D4A]'
                  : roundedScore >= 60
                  ? 'text-[#7A4F17]'
                  : 'text-[#A63A32]'

              return (
                <li
                  key={`${item.session_exercise_id}-${item.set_number}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#171717] truncate">
                      {item.exercise_name} &mdash; Set {item.set_number}
                    </p>
                    {item.recorded_at && (
                      <small className="block font-mono text-xs text-[#68645F] mt-0.5">
                        {new Date(item.recorded_at).toLocaleDateString()}
                      </small>
                    )}
                  </div>
                  <strong className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${scoreClass}`}>
                    {roundedScore}%
                  </strong>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-[#68645F]">
            Saved sets will appear here.
          </p>
        )}
      </section>

      {/* 5. Tracking Tips */}
      <section
        aria-label="Tracking Tips"
        className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-[4px] bg-[#EBE6DC] text-[#BE603D] flex items-center justify-center">
            <Lightbulb className="w-4 h-4" aria-hidden="true" />
          </span>
          <h2 className="font-display text-lg font-semibold text-[#171717]">
            Tracking Tips
          </h2>
        </div>

        <ul className="mt-3.5 space-y-2.5 text-xs text-[#68645F]">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F5D4A]" aria-hidden="true" />
            <span>Place the camera far enough away to keep your full body visible.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F5D4A]" aria-hidden="true" />
            <span>Use a well-lit space and keep the camera steady on a flat surface.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F5D4A]" aria-hidden="true" />
            <span>{cameraAngleText}.</span>
          </li>
        </ul>
      </section>
    </aside>
  )
}
