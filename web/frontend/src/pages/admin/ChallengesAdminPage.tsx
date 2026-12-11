import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Trash2, Flag } from 'lucide-react'
import { api, getErrorMessage } from '@/lib/api'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useState } from 'react'

const schema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  challenge_type: z.enum(['daily', 'weekly', 'monthly', 'special']),
  points_reward: z.coerce.number().min(1),
  starts_at: z.string().min(1, 'Start date required'),
  ends_at: z.string().min(1, 'End date required'),
})

type ChallengeFormData = z.infer<typeof schema>

export default function ChallengesAdminPage() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)

  const { data: challenges = [], isLoading } = useQuery({
    queryKey: ['admin-challenges'],
    queryFn: () => api.get('/gamification/challenges').then(r => r.data),
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ChallengeFormData>({
    resolver: zodResolver(schema),
    defaultValues: { challenge_type: 'weekly', points_reward: 100, title: '', description: '', starts_at: '', ends_at: '' },
  })

  const createMutation = useMutation<any, Error, ChallengeFormData>({
    mutationFn: (data) => api.post('/admin/challenges', {
      ...data,
      starts_at: new Date(data.starts_at).toISOString(),
      ends_at: new Date(data.ends_at).toISOString(),
      goal_criteria: { type: 'workouts_completed', target: 5 },
    }).then(r => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-challenges'] }); reset(); setShowForm(false) },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/challenges/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-challenges'] }),
  })

  const typeColors: Record<string, string> = {
    daily: 'bg-[#E7EFEA] text-[#2F5D4A]',
    weekly: 'bg-[#E6ECF0] text-[#2F4858]',
    monthly: 'bg-[#EBE6DC] text-[#BE603D]',
    special: 'bg-[#F7ECD9] text-[#7A4F17]',
  }

  return (
    <div className="space-y-5 text-[#171717]">
      <div className="flex items-center justify-between border-b border-[#DED9D0] pb-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171717]">Challenges</h1>
          <p className="text-[#68645F] text-sm mt-1">Manage community challenges</p>
        </div>
        <button onClick={() => setShowForm(s => !s)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" aria-hidden="true" /> New Challenge
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="card p-6 space-y-4" noValidate>
          <h2 className="font-display text-xl font-semibold text-[#171717]">Create Challenge</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm text-[#68645F] mb-1.5">Title</label>
              <input {...register('title')} className="input w-full" placeholder="7-Day Consistency Challenge" />
              {errors.title && <p className="text-xs text-[#A63A32] mt-1">{errors.title.message}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm text-[#68645F] mb-1.5">Description</label>
              <textarea {...register('description')} rows={2} className="input w-full resize-none" placeholder="Complete 5 workouts this week to earn bonus points." />
              {errors.description && <p className="text-xs text-[#A63A32] mt-1">{errors.description.message}</p>}
            </div>
            <div>
              <label className="block text-sm text-[#68645F] mb-1.5">Type</label>
              <select {...register('challenge_type')} className="input w-full">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="special">Special</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-[#68645F] mb-1.5">Points Reward</label>
              <input type="number" {...register('points_reward')} className="input w-full" placeholder="500" />
            </div>
            <div>
              <label className="block text-sm text-[#68645F] mb-1.5">Starts At</label>
              <input type="datetime-local" {...register('starts_at')} className="input w-full" />
            </div>
            <div>
              <label className="block text-sm text-[#68645F] mb-1.5">Ends At</label>
              <input type="datetime-local" {...register('ends_at')} className="input w-full" />
            </div>
          </div>
          {createMutation.isError && (
            <p className="text-sm text-[#A63A32]" role="alert">{getErrorMessage(createMutation.error)}</p>
          )}
          <div className="flex gap-3">
            <button type="button" onClick={() => setShowForm(false)} className="btn-ghost">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="btn-primary">
              {createMutation.isPending ? 'Creating…' : 'Create Challenge'}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="flex justify-center py-10"><LoadingSpinner /></div>
      ) : challenges.length === 0 ? (
        <div className="card p-12 text-center">
          <Flag className="w-10 h-10 text-[#68645F] mx-auto mb-3" aria-hidden="true" />
          <p className="text-[#68645F]">No challenges yet. Create one above.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm" aria-label="Challenges admin table">
            <thead>
              <tr className="border-b border-[#DED9D0] text-left">
                <th className="p-4 font-mono text-xs font-medium text-[#68645F] uppercase tracking-wide">Challenge</th>
                <th className="p-4 font-mono text-xs font-medium text-[#68645F] uppercase tracking-wide hidden sm:table-cell">Type</th>
                <th className="p-4 font-mono text-xs font-medium text-[#68645F] uppercase tracking-wide">Points</th>
                <th className="p-4 font-mono text-xs font-medium text-[#68645F] uppercase tracking-wide hidden md:table-cell">Participants</th>
                <th className="p-4 font-mono text-xs font-medium text-[#68645F] uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {challenges.map((ch: any) => (
                <tr key={ch.id} className="border-b border-[#DED9D0] last:border-0 hover:bg-[#F8F6F0]">
                  <td className="p-4">
                    <p className="font-medium text-[#171717]">{ch.title}</p>
                    <p className="text-xs text-[#68645F] truncate max-w-xs">{ch.description}</p>
                  </td>
                  <td className="p-4 hidden sm:table-cell">
                    <span className={cn('badge text-xs', typeColors[ch.challenge_type] ?? '')}>{ch.challenge_type}</span>
                  </td>
                  <td className="p-4 font-mono text-[#BE603D] font-medium">+{ch.points_reward}</td>
                  <td className="p-4 font-mono text-[#68645F] hidden md:table-cell">{ch.participant_count}</td>
                  <td className="p-4">
                    <button
                      onClick={() => { if (window.confirm(`Delete "${ch.title}"?`)) deleteMutation.mutate(ch.id) }}
                      className="btn-ghost p-1.5"
                      aria-label={`Delete challenge: ${ch.title}`}
                    >
                      <Trash2 className="w-4 h-4 text-[#A63A32]" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
