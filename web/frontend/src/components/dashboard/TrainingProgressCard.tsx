import { Link } from 'react-router-dom'

export function TrainingProgressCard({
  level,
  totalPoints,
  pointsToNextLevel,
  streakDays,
}: {
  level: number
  totalPoints: number
  pointsToNextLevel: number
  streakDays: number
}) {
  const safeDenominator = Math.max(1, totalPoints + pointsToNextLevel)
  const xpPct = Math.min(100, Math.round((totalPoints / safeDenominator) * 100))
  const remainingPct = Math.max(0, 100 - xpPct)

  const ringRadius = 38
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - xpPct / 100)

  return (
    <section
      aria-label="Training Progress"
      className="rounded-[6px] border border-[#DED9D0] bg-[#F8F6F0] p-5 md:p-6 flex flex-col justify-between gap-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[4px] bg-[#F1EEE6] border border-[#DED9D0] text-[#D97850] flex items-center justify-center">
            <span
              className="material-symbols-outlined text-lg"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              emoji_events
            </span>
          </span>
          <h2 className="font-display text-xl font-semibold text-[#171717] leading-tight">
            Training Progress
          </h2>
        </div>

        <span className="px-2.5 py-0.5 rounded-[2px] bg-[#191919] text-[#F8F6F0] font-mono text-[11px] font-semibold uppercase tracking-wide">
          Level {level}
        </span>
      </div>

      {/* Circular Ring + Next Milestone Horizontal Bar */}
      <div className="flex items-center gap-5">
        <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 96 96" className="w-24 h-24 -rotate-90" aria-hidden="true">
            <circle
              cx="48"
              cy="48"
              r={ringRadius}
              fill="none"
              stroke="#DED9D0"
              strokeWidth="8"
            />
            <circle
              cx="48"
              cy="48"
              r={ringRadius}
              fill="none"
              stroke="#D97850"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
            />
          </svg>
          <span className="absolute text-xl font-bold text-[#171717] tabular-nums">
            {xpPct}%
          </span>
        </div>

        <div className="flex-1 space-y-2 min-w-0">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F]">Next Milestone</p>
            <p className="text-base font-semibold text-[#171717] truncate">
              Reach Level {level + 1}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-[2px] bg-[#DED9D0] overflow-hidden">
              <div
                className="h-full bg-[#191919] transition-all"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#68645F] tabular-nums shrink-0">
              {remainingPct}%
            </span>
          </div>

          <p className="font-mono text-[11px] text-[#68645F] tabular-nums">
            {totalPoints.toLocaleString()} XP · {pointsToNextLevel.toLocaleString()} XP to go
          </p>
        </div>
      </div>

      {/* Bottom Interactive Milestone Banner */}
      <div className="space-y-2">
        <Link
          to="/achievements"
          className="flex items-center justify-between gap-3 rounded-[4px] bg-[#F1EEE6] hover:bg-[#EBE6DC] border border-[#DED9D0] px-3.5 py-3 transition-colors group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-lg text-[#D97850] shrink-0" aria-hidden="true">
              star
            </span>
            <p className="text-[12px] text-[#171717] font-medium truncate">
              {streakDays > 0
                ? `${streakDays}-day streak active — view earned badges`
                : 'Keep going! Unlock achievements as you train'}
            </p>
          </div>
          <span className="material-symbols-outlined text-base text-[#68645F] group-hover:text-[#171717] shrink-0" aria-hidden="true">
            chevron_right
          </span>
        </Link>

        <div className="flex items-center justify-between px-1 text-[12px]">
          <Link to="/achievements" className="text-[#171717] underline decoration-[#D97850] underline-offset-4 font-medium hover:text-[#BE603D] transition-colors">
            Achievements →
          </Link>
          <Link to="/leaderboard" className="text-[#2F5D4A] hover:underline font-medium">
            Leaderboard →
          </Link>
        </div>
      </div>
    </section>
  )
}
