import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { toast } from '@/components/ui/Toast'

type LeaderboardEntry = {
  rank: number
  display_name: string
  total_points: number
  current_streak_days: number
  level: number
  is_current_user: boolean
}

type Challenge = {
  id: string
  title: string
  description: string
  challenge_type: string
  points_reward: number
  ends_at: string
  participant_count: number
  is_joined: boolean
  progress: number | null
}

const podiumStyle = [
  'border-[#D97850] bg-[#EBE6DC] text-[#BE603D]',
  'border-[#DED9D0] bg-[#F1EEE6] text-[#2F4858]',
  'border-[#DED9D0] bg-[#F8F6F0] text-[#68645F]',
]

export default function LeaderboardPage() {
  const queryClient = useQueryClient()
  const leaderboard = useQuery({
    queryKey: ['leaderboard', 'week'],
    queryFn: () => api.get('/gamification/leaderboard', { params: { limit: 50 } }).then(response => response.data),
  })
  const challenges = useQuery<Challenge[]>({
    queryKey: ['challenges'],
    queryFn: () => api.get('/gamification/challenges').then(response => response.data),
  })
  const joinChallenge = useMutation({
    mutationFn: (challengeId: string) => api.post('/gamification/challenges/join', { challenge_id: challengeId }),
    onSuccess: () => {
      toast.success('You joined the challenge.')
      queryClient.invalidateQueries({ queryKey: ['challenges'] })
    },
    onError: error => toast.error(getErrorMessage(error)),
  })

  const entries: LeaderboardEntry[] = leaderboard.data?.entries ?? []
  const podium = [...entries].sort((a, b) => a.rank - b.rank).slice(0, 3)
  const currentUserEntry = entries.find(entry => entry.is_current_user)
  const challengeList = challenges.data ?? []

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 pb-16 pt-2 text-[#171717]">
      <header className="flex flex-col gap-2 border-b border-[#DED9D0] pb-4">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-[#BE603D]">Community</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#171717]">Weekly leaderboard</h1>
        <p className="max-w-2xl text-sm text-[#68645F]">
          Rankings use saved workout points. Public rankings show display names, never account email addresses.
        </p>
      </header>

      {leaderboard.isLoading ? (
        <div className="flex justify-center rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-12" role="status">
          <LoadingSpinner />
        </div>
      ) : leaderboard.isError ? (
        <p className="rounded-[4px] border border-[#A63A32]/30 bg-[#F6E2DF] p-4 text-sm text-[#7A231D]" role="alert">
          Could not load the leaderboard: {getErrorMessage(leaderboard.error)}
        </p>
      ) : (
        <>
          {podium.length > 0 && (
            <section aria-label="Top weekly rankings" className="grid gap-4 md:grid-cols-3">
              {podium.map((entry, index) => (
                <article key={entry.rank} className={`rounded-[6px] border p-5 ${podiumStyle[index]}`}>
                  <p className="font-mono text-xs font-medium uppercase tracking-widest">Rank {entry.rank}</p>
                  <h2 className="mt-3 truncate font-display text-xl font-semibold text-[#171717]">{entry.display_name}</h2>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#171717]">
                    {entry.total_points.toLocaleString()} <span className="font-sans text-sm font-normal text-[#68645F]">pts</span>
                  </p>
                  <div className="mt-3 flex justify-between font-mono text-xs text-[#68645F]">
                    <span>Level {entry.level}</span>
                    <span>{entry.current_streak_days} day streak</span>
                  </div>
                </article>
              ))}
            </section>
          )}

          <section className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#171717]">Your weekly standing</h2>
                <p className="mt-1 font-mono text-xs text-[#68645F]">
                  {leaderboard.data.total_users} participants
                </p>
              </div>
              {currentUserEntry && (
                <p className="rounded-[4px] bg-[#EBE6DC] border border-[#DED9D0] px-3 py-2 font-mono text-xs font-medium text-[#171717]">
                  Your rank: #{leaderboard.data.current_user_rank} · {currentUserEntry.total_points.toLocaleString()} points
                </p>
              )}
            </div>
            {entries.length === 0 ? (
              <p className="rounded-[4px] bg-[#F8F6F0] border border-dashed border-[#DED9D0] p-6 text-center text-sm text-[#68645F]">
                No leaderboard activity yet. Complete a workout to earn points.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="font-mono text-xs uppercase tracking-wide text-[#68645F] border-b border-[#DED9D0]">
                    <tr>
                      <th className="px-3 py-3" scope="col">Rank</th>
                      <th className="px-3 py-3" scope="col">Athlete</th>
                      <th className="px-3 py-3 text-right" scope="col">Weekly points</th>
                      <th className="px-3 py-3 text-right" scope="col">Level</th>
                      <th className="px-3 py-3 text-right" scope="col">Streak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED9D0]">
                    {entries.map(entry => (
                      <tr key={`${entry.rank}-${entry.display_name}`} className={entry.is_current_user ? 'bg-[#EBE6DC]/70' : 'hover:bg-[#F8F6F0]'}>
                        <td className="px-3 py-3 font-mono text-[#171717]">#{entry.rank}</td>
                        <td className="px-3 py-3 font-semibold text-[#171717]">
                          {entry.display_name}{entry.is_current_user && <span className="ml-2 font-mono text-xs text-[#BE603D]">You</span>}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-[#171717]">{entry.total_points.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right font-mono text-[#68645F]">{entry.level}</td>
                        <td className="px-3 py-3 text-right font-mono text-[#68645F]">{entry.current_streak_days} days</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section aria-labelledby="community-challenges-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-widest text-[#2F5D4A]">Take part</p>
            <h2 id="community-challenges-heading" className="mt-1 font-display text-2xl font-semibold text-[#171717]">Active challenges</h2>
          </div>
          <Link to="/challenges" className="text-sm font-medium text-[#BE603D] editorial-underline-link">View all challenges</Link>
        </div>
        {challenges.isLoading ? (
          <div className="flex justify-center rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-8" role="status"><LoadingSpinner /></div>
        ) : challenges.isError ? (
          <p className="rounded-[4px] border border-[#A63A32]/30 bg-[#F6E2DF] p-4 text-sm text-[#7A231D]" role="alert">
            Could not load challenges: {getErrorMessage(challenges.error)}
          </p>
        ) : challengeList.length === 0 ? (
          <p className="rounded-[4px] border border-[#DED9D0] bg-[#F1EEE6] p-6 text-sm text-[#68645F]">No active challenges right now.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {challengeList.slice(0, 4).map(challenge => (
              <article key={challenge.id} className="rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] p-5 hover:border-[#D97850]/50 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-[#68645F]">{challenge.challenge_type}</p>
                    <h3 className="mt-1 font-display text-xl font-semibold text-[#171717]">{challenge.title}</h3>
                  </div>
                  <span className="rounded-[4px] bg-[#EBE6DC] border border-[#DED9D0] px-2.5 py-1 font-mono text-xs font-medium text-[#BE603D]">+{challenge.points_reward} pts</span>
                </div>
                <p className="mt-2 text-sm text-[#68645F]">{challenge.description}</p>
                <p className="mt-4 font-mono text-xs text-[#68645F]">{challenge.participant_count} participants</p>
                {challenge.is_joined ? (
                  <p className="mt-3 text-sm font-medium text-[#2F5D4A]">Joined · {Math.round((challenge.progress ?? 0) * 100)}% complete</p>
                ) : (
                  <button
                    type="button"
                    disabled={joinChallenge.isPending}
                    onClick={() => joinChallenge.mutate(challenge.id)}
                    className="mt-3 rounded-[2px] bg-[#191919] hover:bg-[#D97850] px-4 py-2 text-xs font-medium text-[#F8F6F0] disabled:opacity-50 transition-colors"
                  >
                    {joinChallenge.isPending ? 'Joining…' : 'Join challenge'}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
