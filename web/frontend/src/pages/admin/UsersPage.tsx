import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Search, Shield, UserX, UserCheck } from 'lucide-react'
import { api } from '@/lib/api'
import { cn, formatDate } from '@/lib/utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

export default function UsersAdminPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', page, search],
    queryFn: () => api.get('/admin/users', { params: { page, page_size: 50, search: search || undefined } }).then(r => r.data),
    placeholderData: prev => prev,
  })

  const updateMutation = useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: object }) =>
      api.patch(`/admin/users/${userId}`, body).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  const users: any[] = data?.items ?? []

  return (
    <div className="space-y-5 text-[#1C1B1B]">
      <div className="border-b border-[#E8E6DC] pb-4">
        <h1 className="font-display text-3xl font-semibold text-[#141413]">Users</h1>
        <p className="font-mono text-xs text-[#5E5F5C] mt-1">{data?.total ?? '–'} total users</p>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#87867F]" aria-hidden="true" />
        <input
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
          placeholder="Search by name or email…"
          className="input w-full pl-9"
          aria-label="Search users"
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><LoadingSpinner /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm" aria-label="Users table">
            <thead>
              <tr className="border-b border-[#E8E6DC] text-left">
                <th className="p-4 font-mono text-xs font-medium text-[#5E5F5C] uppercase tracking-wide">User</th>
                <th className="p-4 font-mono text-xs font-medium text-[#5E5F5C] uppercase tracking-wide hidden sm:table-cell">Joined</th>
                <th className="p-4 font-mono text-xs font-medium text-[#5E5F5C] uppercase tracking-wide">Role</th>
                <th className="p-4 font-mono text-xs font-medium text-[#5E5F5C] uppercase tracking-wide">Status</th>
                <th className="p-4 font-mono text-xs font-medium text-[#5E5F5C] uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u: any) => (
                <tr key={u.id} className="border-b border-[#E8E6DC] last:border-0 hover:bg-[#FDF8F7]">
                  <td className="p-4">
                    <p className="font-medium text-[#141413]">{u.display_name}</p>
                    <p className="font-mono text-xs text-[#5E5F5C]">{u.email}</p>
                  </td>
                  <td className="p-4 font-mono text-xs text-[#464742] hidden sm:table-cell">{formatDate(u.created_at)}</td>
                  <td className="p-4">
                    <span className={cn(
                      'badge text-xs',
                      u.role === 'admin' ? 'bg-[#E3DACC] text-[#9E472A] border border-[#D97757]/35' : 'bg-[#FDF8F7] text-[#464742] border border-[#E8E6DC]'
                    )}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className={cn('badge text-xs', u.is_active ? 'bg-[#E8F2EC] text-[#2D6A4F]' : 'bg-[#FFDAD6] text-[#93000A]')}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateMutation.mutate({ userId: u.id, body: { is_active: !u.is_active } })}
                        title={u.is_active ? 'Deactivate user' : 'Activate user'}
                        className="btn-ghost p-1.5"
                        aria-label={u.is_active ? `Deactivate ${u.display_name}` : `Activate ${u.display_name}`}
                      >
                        {u.is_active
                          ? <UserX className="w-4 h-4 text-[#BA1A1A]" />
                          : <UserCheck className="w-4 h-4 text-[#2D6A4F]" />
                        }
                      </button>
                      {u.role !== 'admin' && (
                        <button
                          onClick={() => updateMutation.mutate({ userId: u.id, body: { role: 'admin' } })}
                          title="Promote to admin"
                          className="btn-ghost p-1.5"
                          aria-label={`Promote ${u.display_name} to admin`}
                        >
                          <Shield className="w-4 h-4 text-[#9E472A]" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > 50 && (
        <div className="flex items-center justify-center gap-3" role="navigation" aria-label="Pagination">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-ghost disabled:opacity-40">Previous</button>
          <span className="font-mono text-xs text-[#5E5F5C]">Page {page}</span>
          <button onClick={() => setPage(p => p + 1)} disabled={users.length < 50} className="btn-ghost disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  )
}
