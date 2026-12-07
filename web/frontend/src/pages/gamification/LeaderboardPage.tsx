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
  'border-amber-300/50 bg-amber-300/10 text-amber-200',
  'border-slate-300/40 bg-slate-300/10 text-slate-200',
  'border-orange-400/40 bg-orange-400/10 text-orange-200',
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
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 pb-16 pt-6 text-on-surface">
      <header className="flex flex-col gap-2">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Community</p>
        <h1 className="text-3xl font-bold tracking-tight">Weekly leaderboard</h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Rankings use saved workout points. Public rankings show display names, never account email addresses.
        </p>
      </header>

      {leaderboard.isLoading ? (
        <div className="flex justify-center rounded-2xl bg-surface-container-low p-12" role="status">
          <LoadingSpinner />
        </div>
      ) : leaderboard.isError ? (
        <p className="rounded-xl border border-on-error/30 bg-error-container/30 p-4 text-sm text-on-error" role="alert">
          Could not load the leaderboard: {getErrorMessage(leaderboard.error)}
        </p>
      ) : (
        <>
          {podium.length > 0 && (
            <section aria-label="Top weekly rankings" className="grid gap-4 md:grid-cols-3">
              {podium.map((entry, index) => (
                <article key={entry.rank} className={`rounded-2xl border p-5 ${podiumStyle[index]}`}>
                  <p className="text-xs font-bold uppercase tracking-widest">Rank {entry.rank}</p>
                  <h2 className="mt-3 truncate text-xl font-bold text-on-surface">{entry.display_name}</h2>
                  <p className="mt-2 text-3xl font-black">
                    {entry.total_points.toLocaleString()} <span className="text-sm font-medium">pts</span>
                  </p>
                  <div className="mt-3 flex justify-between text-xs text-on-surface-variant">
                    <span>Level {entry.level}</span>
                    <span>{entry.current_streak_days} day streak</span>
                  </div>
                </article>
              ))}
            </section>
          )}

          <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Your weekly standing</h2>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {leaderboard.data.total_users} participants
                </p>
              </div>
              {currentUserEntry && (
                <p className="rounded-lg bg-primary-container/15 px-3 py-2 text-sm font-semibold text-primary">
                  Your rank: #{leaderboard.data.current_user_rank} · {currentUserEntry.total_points.toLocaleString()} points
                </p>
              )}
            </div>
            {entries.length === 0 ? (
              <p className="rounded-xl bg-surface-container p-6 text-center text-sm text-on-surface-variant">
                No leaderboard activity yet. Complete a workout to earn points.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-on-surface-variant">
                    <tr>
                      <th className="px-3 py-3" scope="col">Rank</th>
                      <th className="px-3 py-3" scope="col">Athlete</th>
                      <th className="px-3 py-3 text-right" scope="col">Weekly points</th>
                      <th className="px-3 py-3 text-right" scope="col">Level</th>
                      <th className="px-3 py-3 text-right" scope="col">Streak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {entries.map(entry => (
                      <tr key={`${entry.rank}-${entry.display_name}`} className={entry.is_current_user ? 'bg-primary-container/10' : ''}>
                        <td className="px-3 py-3 font-mono">#{entry.rank}</td>
                        <td className="px-3 py-3 font-semibold">
                          {entry.display_name}{entry.is_current_user && <span className="ml-2 text-xs text-primary">You</span>}
                        </td>
                        <td className="px-3 py-3 text-right font-mono">{entry.total_points.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right">{entry.level}</td>
                        <td className="px-3 py-3 text-right">{entry.current_streak_days} days</td>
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
            <p className="text-xs font-bold uppercase tracking-widest text-secondary">Take part</p>
            <h2 id="community-challenges-heading" className="mt-1 text-2xl font-bold">Active challenges</h2>
          </div>
          <Link to="/challenges" className="text-sm font-semibold text-primary underline">View all challenges</Link>
        </div>
        {challenges.isLoading ? (
          <div className="flex justify-center rounded-2xl bg-surface-container-low p-8" role="status"><LoadingSpinner /></div>
        ) : challenges.isError ? (
          <p className="rounded-xl border border-on-error/30 bg-error-container/30 p-4 text-sm text-on-error" role="alert">
            Could not load challenges: {getErrorMessage(challenges.error)}
          </p>
        ) : challengeList.length === 0 ? (
          <p className="rounded-xl bg-surface-container-low p-6 text-sm text-on-surface-variant">No active challenges right now.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {challengeList.slice(0, 4).map(challenge => (
              <article key={challenge.id} className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-on-surface-variant">{challenge.challenge_type}</p>
                    <h3 className="mt-1 text-lg font-bold">{challenge.title}</h3>
                  </div>
                  <span className="rounded-lg bg-primary-container/15 px-2 py-1 text-sm font-semibold text-primary">+{challenge.points_reward} pts</span>
                </div>
                <p className="mt-2 text-sm text-on-surface-variant">{challenge.description}</p>
                <p className="mt-4 text-xs text-on-surface-variant">{challenge.participant_count} participants</p>
                {challenge.is_joined ? (
                  <p className="mt-3 text-sm font-semibold text-secondary">Joined · {Math.round((challenge.progress ?? 0) * 100)}% complete</p>
                ) : (
                  <button
                    type="button"
                    disabled={joinChallenge.isPending}
                    onClick={() => joinChallenge.mutate(challenge.id)}
                    className="mt-3 rounded-lg bg-surface-container-high px-4 py-2 text-sm font-semibold disabled:opacity-50"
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
