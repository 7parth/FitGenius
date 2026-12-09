import { useEffect, useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'

interface SidebarProps {
  isOpen?: boolean
  onClose?: () => void
}

const PRIMARY_NAV = [
  { label: 'Dashboard', to: '/dashboard', icon: 'home' },
  { label: 'Workouts', to: '/workout/recommend', icon: 'fitness_center' },
  { label: 'Pose Tracker', to: '/workout/pose', icon: 'accessibility_new', accentDot: true },
  { label: 'Nutrition', to: '/nutrition', icon: 'restaurant_menu' },
  { label: 'Progress', to: '/progress', icon: 'bar_chart' },
]

const SECONDARY_NAV = [
  { label: 'Exercises', to: '/exercises', icon: 'exercise' },
  { label: 'AI Coach', to: '/coach', icon: 'neurology' },
  { label: 'Wearables', to: '/wearables', icon: 'watch' },
  { label: 'Achievements', to: '/achievements', icon: 'emoji_events' },
  { label: 'Leaderboard', to: '/leaderboard', icon: 'leaderboard' },
  { label: 'Challenges', to: '/challenges', icon: 'flag' },
]

const ADMIN_NAV = [
  { label: 'Admin Dashboard', to: '/admin', icon: 'admin_panel_settings' },
  { label: 'Manage Users', to: '/admin/users', icon: 'manage_accounts' },
  { label: 'Manage Exercises', to: '/admin/exercises', icon: 'edit_note' },
  { label: 'Manage Challenges', to: '/admin/challenges', icon: 'military_tech' },
]

export function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const { user, logout } = useAuthStore()
  const [secondaryOpen, setSecondaryOpen] = useState(true)

  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get('/health', { baseURL: '' }).then((r) => r.data),
    staleTime: 60_000,
    retry: 1,
  })

  const progress = useQuery({
    queryKey: ['progress-summary'],
    queryFn: () => api.get('/progress/summary').then((r) => r.data).catch(() => null),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })

  useEffect(() => {
    if (!isOpen || !onClose) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const handleLinkClick = () => {
    if (onClose) onClose()
  }

  const dbOk = health.data?.checks?.database === 'ok'
  const streakDays: number = progress.data?.current_streak_days ?? 0

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-50 w-[264px] shrink-0 bg-[#11141D]/95 backdrop-blur-2xl border-r border-white/[0.06] flex flex-col justify-between p-4 select-none transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-4 overflow-y-auto pr-0.5">
          {/* Brand Logo Lockup */}
          <div className="flex items-center justify-between px-2 pt-1.5 pb-1">
            <Link to="/dashboard" onClick={handleLinkClick} className="flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8FD3FF] via-[#38BDF8] to-[#00F0FF] flex items-center justify-center text-[#0B111E] shadow-[0_6px_20px_rgba(56,189,248,0.35)] group-hover:brightness-110 transition">
                <span
                  className="material-symbols-outlined text-xl font-bold"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  bolt
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-display text-lg font-bold tracking-tight text-white leading-none">
                  FitGenius
                </span>
                <span className="text-[11px] font-medium text-[#8C96A9] tracking-wide mt-1">
                  AI Fitness &amp; Pose
                </span>
              </div>
            </Link>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:text-white hover:bg-white/[0.06]"
                aria-label="Close navigation menu"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">close</span>
              </button>
            )}
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={handleLinkClick}
                className={({ isActive }) =>
                  `flex items-center justify-between px-4 py-2.5 rounded-full text-[13.5px] font-medium transition-all group ${
                    isActive
                      ? 'bg-gradient-to-r from-[#93D5FF] to-[#6DC5FC] text-[#0C1220] font-semibold shadow-[0_8px_22px_rgba(147,213,255,0.28)]'
                      : 'text-[#A2ACBE] hover:bg-white/[0.05] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <span
                        className={`material-symbols-outlined text-[19px] ${
                          isActive ? 'text-[#0C1220]' : 'text-[#848FA4] group-hover:text-[#93D5FF]'
                        }`}
                        style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </div>
                    {item.accentDot && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isActive ? 'bg-[#0C1220]' : 'bg-secondary shadow-[0_0_8px_rgba(78,222,163,0.7)]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Training, AI Coach & Community */}
          <div className="border-t border-white/[0.06] pt-3">
            <button
              type="button"
              onClick={() => setSecondaryOpen((v) => !v)}
              aria-expanded={secondaryOpen}
              className="w-full flex items-center justify-between px-3 py-1 text-[11px] uppercase tracking-wider text-[#7F899E] hover:text-white transition-colors font-semibold"
            >
              <span>Training &amp; Community</span>
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                {secondaryOpen ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {secondaryOpen && (
              <nav aria-label="Secondary navigation" className="mt-1.5 flex flex-col gap-0.5">
                {SECONDARY_NAV.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={handleLinkClick}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-1.5 rounded-full text-[13px] font-medium transition-all ${
                        isActive
                          ? 'bg-[#93D5FF]/15 text-[#93D5FF] font-semibold border border-[#93D5FF]/25'
                          : 'text-[#9BA5B8] hover:bg-white/[0.04] hover:text-white'
                      }`
                    }
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            )}
          </div>

          {/* Admin Section */}
          {user?.role === 'admin' && (
            <div className="pt-2 border-t border-white/[0.06]">
              <p className="px-3 pb-1 text-[11px] uppercase tracking-wider text-[#7F899E] font-semibold">
                Administration
              </p>
              <nav aria-label="Admin navigation" className="flex flex-col gap-0.5">
                {ADMIN_NAV.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/admin'}
                    onClick={handleLinkClick}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-1.5 rounded-full text-[13px] transition-all ${
                        isActive
                          ? 'bg-[#93D5FF]/15 text-[#93D5FF] font-semibold'
                          : 'text-[#9BA5B8] hover:bg-white/[0.04] hover:text-white'
                      }`
                    }
                  >
                    <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
          )}
        </div>

        {/* Bottom Consistency Widget + Settings & Logout */}
        <div className="flex flex-col gap-1 pt-3 border-t border-white/[0.06]">
          <Link
            to="/challenges"
            onClick={handleLinkClick}
            className="mb-2 p-3 rounded-2xl bg-gradient-to-br from-[#232024]/90 to-[#161923]/95 border border-white/[0.08] hover:border-amber-400/30 transition-all flex items-center gap-3"
          >
            <span className="w-8 h-8 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0">
              <span
                className="material-symbols-outlined text-lg"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                bolt
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-white leading-tight truncate">
                Stay Consistent!
              </p>
              <p className="text-[11px] text-[#9BA5B8] mt-0.5 truncate">
                {streakDays > 0
                  ? `${streakDays}-day training streak`
                  : "You're doing great"}
              </p>
            </div>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                dbOk ? 'bg-secondary shadow-[0_0_8px_rgba(78,222,163,0.8)]' : 'bg-on-error'
              }`}
              title={dbOk ? 'Database connected' : 'Database offline'}
              aria-label={dbOk ? 'Database connected' : 'Database offline'}
            />
          </Link>

          <NavLink
            to="/settings/accessibility"
            onClick={handleLinkClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-1.5 rounded-full text-[13px] transition-all ${
                isActive
                  ? 'bg-[#93D5FF]/15 text-[#93D5FF] font-semibold'
                  : 'text-[#9BA5B8] hover:bg-white/[0.04] hover:text-white'
              }`
            }
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">accessibility_new</span>
            <span>Accessibility</span>
          </NavLink>

          <NavLink
            to="/settings/integrations"
            onClick={handleLinkClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-1.5 rounded-full text-[13px] transition-all ${
                isActive
                  ? 'bg-[#93D5FF]/15 text-[#93D5FF] font-semibold'
                  : 'text-[#9BA5B8] hover:bg-white/[0.04] hover:text-white'
              }`
            }
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">cable</span>
            <span>Integrations</span>
          </NavLink>

          <NavLink
            to="/settings/profile"
            onClick={handleLinkClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-1.5 rounded-full text-[13px] transition-all ${
                isActive
                  ? 'bg-[#93D5FF]/15 text-[#93D5FF] font-semibold'
                  : 'text-[#9BA5B8] hover:bg-white/[0.04] hover:text-white'
              }`
            }
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">settings</span>
            <span>Settings</span>
          </NavLink>

          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-3 px-4 py-1.5 rounded-full text-[13px] text-[#9BA5B8] hover:text-on-error hover:bg-error-container/40 transition-all text-left"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">logout</span>
            <span>Log Out</span>
          </button>
        </div>
      </aside>
    </>
  )
}
