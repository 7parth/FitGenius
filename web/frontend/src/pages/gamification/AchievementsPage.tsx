import { useQuery } from '@tanstack/react-query'
import { Trophy } from 'lucide-react'
import { api } from '@/lib/api'
import { cn, badgeTierColor } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import TopographyPattern from '@/components/brand/TopographyPattern'

export default function AchievementsPage() {
  const { data: earned = [], isLoading: earnedLoading } = useQuery({
    queryKey: ['my-achievements'],
    queryFn: () => api.get('/gamification/achievements').then(r => r.data),
  })

  const { data: summary } = useQuery({
    queryKey: ['gamification-summary'],
    queryFn: () => api.get('/gamification/summary').then(r => r.data),
  })

  return (
    <div className="space-y-6 text-[#171717]">
      <div className="flex items-center justify-between border-b border-[#DED9D0] pb-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#171717]">Achievements</h1>
          <p className="font-mono text-xs text-[#68645F] mt-1">
            {earned.length} earned · {summary?.total_points ?? 0} total points
          </p>
        </div>
        <div className="relative overflow-hidden rounded-[6px] bg-[#191919] text-[#F8F6F0] px-4 py-2 text-center border border-[#191919]">
          <TopographyPattern tone="copper" opacity={0.14} />
          <div className="relative z-10">
            <p className="font-display text-2xl font-semibold text-[#D97850]">Lv.{summary?.level ?? 1}</p>
            <p className="font-mono text-[11px] text-[#DED9D0]">Current level</p>
          </div>
        </div>
      </div>

      {/* Streak banner */}
      {summary?.current_streak_days > 0 && (
        <div className="rounded-[6px] p-4 border border-[#DED9D0] bg-[#EBE6DC] flex items-center gap-4">
          <div className="text-3xl" aria-hidden="true">🔥</div>
          <div>
            <p className="font-semibold text-[#171717]">{summary.current_streak_days}-day streak!</p>
            <p className="font-mono text-xs text-[#68645F]">
              Longest ever: {summary.longest_streak_days} days · Keep it up!
            </p>
          </div>
        </div>
      )}

      {earnedLoading ? (
        <div className="flex justify-center py-10"><LoadingSpinner /></div>
      ) : earned.length === 0 ? (
        <div className="card p-12 text-center">
          <Trophy className="w-12 h-12 text-[#68645F] mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold text-[#171717] mb-1">No achievements yet</h3>
          <p className="text-sm text-[#68645F]">Complete workouts to start earning badges!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" role="list">
          {earned.map((ua: any) => {
            const ach = ua.achievement
            if (!ach) return null
            return (
              <div
                key={ach.id}
                role="listitem"
                className="card p-5 border border-[#DED9D0] transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className={cn('w-12 h-12 rounded-[6px] flex items-center justify-center text-xl flex-shrink-0 border', badgeTierColor(ach.tier))} aria-hidden="true">
                    🏆
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-[#171717] truncate">{ach.name}</h3>
                      <span className={cn('badge text-xs border flex-shrink-0', badgeTierColor(ach.tier))}>
                        {ach.tier}
                      </span>
                    </div>
                    <p className="text-sm text-[#68645F] mt-1 leading-snug">{ach.description}</p>
                    <div className="flex items-center justify-between mt-3">
                      <span className="font-mono text-xs text-[#BE603D] font-medium">+{ach.points_value} pts</span>
                      <span className="font-mono text-xs text-[#68645F]">
                        {new Date(ua.earned_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
