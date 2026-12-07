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
      className="glass-card rounded-[26px] p-5 md:p-6 flex flex-col justify-between gap-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center">
            <span
              className="material-symbols-outlined text-lg"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              emoji_events
            </span>
          </span>
          <h2 className="font-display text-lg font-bold text-white leading-tight">
            Training Progress
          </h2>
        </div>

        <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-[12px] font-semibold">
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
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="8"
            />
            <circle
              cx="48"
              cy="48"
              r={ringRadius}
              fill="none"
              stroke="#93D5FF"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
            />
          </svg>
          <span className="absolute font-display text-xl font-bold text-white tabular-nums">
            {xpPct}%
          </span>
        </div>

        <div className="flex-1 space-y-2 min-w-0">
          <div>
            <p className="text-[12px] text-[#8E98AB]">Next Milestone</p>
            <p className="font-display text-base font-semibold text-white truncate">
              Reach Level {level + 1}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5CE1E6] to-[#93D5FF] transition-all"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-[#B7C0D1] tabular-nums shrink-0">
              {remainingPct}%
            </span>
          </div>

          <p className="text-[11.5px] text-[#8E98AB] tabular-nums">
            {totalPoints.toLocaleString()} XP · {pointsToNextLevel.toLocaleString()} XP to go
          </p>
        </div>
      </div>

      {/* Bottom Interactive Milestone Banner */}
      <div className="space-y-2">
        <Link
          to="/achievements"
          className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] px-3.5 py-3 transition-colors group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-lg text-amber-300 shrink-0" aria-hidden="true">
              star
            </span>
            <p className="text-[12px] text-[#D6DCE8] truncate">
              {streakDays > 0
                ? `${streakDays}-day streak active — view earned badges`
                : 'Keep going! Unlock achievements as you train'}
            </p>
          </div>
          <span className="material-symbols-outlined text-base text-[#8E98AB] group-hover:text-white shrink-0" aria-hidden="true">
            chevron_right
          </span>
        </Link>

        <div className="flex items-center justify-between px-1 text-[12px]">
          <Link to="/achievements" className="text-[#93D5FF] hover:underline font-medium">
            Achievements →
          </Link>
          <Link to="/leaderboard" className="text-secondary hover:underline font-medium">
            Leaderboard →
          </Link>
        </div>
      </div>
    </section>
  )
}
