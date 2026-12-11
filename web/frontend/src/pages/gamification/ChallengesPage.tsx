import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Flag, Users, Clock, CheckCircle2, Zap } from 'lucide-react'
import { api, getErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'

export default function ChallengesPage() {
  const qc = useQueryClient()

  const { data: challenges = [], isLoading } = useQuery({
    queryKey: ['challenges'],
    queryFn: () => api.get('/gamification/challenges').then(r => r.data),
  })

  const joinMutation = useMutation({
    mutationFn: (challengeId: string) =>
      api.post('/gamification/challenges/join', { challenge_id: challengeId }),
    onSuccess: () => {
      toast.success('You joined the challenge.')
      qc.invalidateQueries({ queryKey: ['challenges'] })
    },
    onError: error => toast.error(getErrorMessage(error)),
  })

  const typeColors: Record<string, string> = {
    daily: 'bg-[#E8F2EC] text-[#2D6A4F] border-[#2D6A4F]/30',
    weekly: 'bg-[#E6ECF2] text-[#1D3557] border-[#1D3557]/30',
    monthly: 'bg-[#E3DACC] text-[#9E472A] border-[#D97757]/35',
    special: 'bg-[#FEF3C7] text-[#78350F] border-[#F59E0B]/40',
  }

  const daysLeft = (endsAt: string) => {
    const diff = new Date(endsAt).getTime() - Date.now()
    return Math.max(0, Math.ceil(diff / 86400000))
  }

  return (
    <div className="space-y-6 text-[#1C1B1B]">
      <div className="border-b border-[#E8E6DC] pb-4">
        <h1 className="font-display text-3xl font-semibold text-[#141413]">Challenges</h1>
        <p className="text-sm text-[#464742] mt-1">Join community challenges to earn bonus points and badges</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><LoadingSpinner /></div>
      ) : challenges.length === 0 ? (
        <div className="card p-12 text-center">
          <Flag className="w-12 h-12 text-[#87867F] mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold text-[#141413] mb-1">No active challenges</h3>
          <p className="text-sm text-[#5E5F5C]">Check back soon — new challenges are added regularly.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" role="list">
          {challenges.map((ch: any) => {
            const left = daysLeft(ch.ends_at)
            const isUrgent = left <= 2
            return (
              <div key={ch.id} role="listitem" className="card p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap gap-2 mb-2">
                      <span className={cn('badge border text-xs', typeColors[ch.challenge_type] ?? 'bg-[#FDF8F7] text-[#464742] border-[#C7C7C0]')}>
                        {ch.challenge_type}
                      </span>
                      {isUrgent && (
                        <span className="badge bg-[#FFDAD6] text-[#93000A] border-[#BA1A1A]/30 text-xs">
                          Ends soon
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-[#141413]">{ch.title}</h3>
                    <p className="text-sm text-[#464742] mt-1 leading-snug">{ch.description}</p>
                  </div>
                  <div className="text-center flex-shrink-0">
                    <div className="w-12 h-12 rounded-[6px] bg-[#E3DACC] border border-[#C7C7C0] flex items-center justify-center">
                      <Zap className="w-5 h-5 text-[#9E472A]" aria-hidden="true" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between font-mono text-xs text-[#5E5F5C]">
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" aria-hidden="true" />
                    {ch.participant_count} joined
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {left > 0 ? `${left}d left` : 'Ended'}
                  </span>
                  <span className="text-[#9E472A] font-medium">+{ch.points_reward} pts</span>
                </div>

                {ch.is_joined && ch.progress != null && <div className="font-mono text-xs text-[#2D6A4F]">Progress: {Math.round(ch.progress * 100)}%</div>}
                <button
                  onClick={() => joinMutation.mutate(ch.id)}
                  disabled={joinMutation.isPending || ch.is_joined}
                  className="btn-primary w-full text-sm py-2 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {joinMutation.isPending ? 'Joining…' : ch.is_joined ? 'Joined' : 'Join Challenge'}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
