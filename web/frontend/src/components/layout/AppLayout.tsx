import { useEffect, useRef, useState } from 'react'
import { Outlet, NavLink, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Sidebar } from './Sidebar'
import { NotificationBell } from './NotificationBell'
import { ToastContainer } from '@/components/ui/Toast'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'

const MOBILE_TABS = [
  { to: '/dashboard', icon: 'home', label: 'Dashboard' },
  { to: '/workout/recommend', icon: 'fitness_center', label: 'Workouts' },
  { to: '/workout/pose', icon: 'accessibility_new', label: 'Pose' },
  { to: '/nutrition', icon: 'restaurant_menu', label: 'Nutrition' },
  { to: '/progress', icon: 'bar_chart', label: 'Progress' },
]

export function AppLayout() {
  const { user, logout } = useAuthStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const fatigueQuery = useQuery({
    queryKey: ['wearable-fatigue', 'header'],
    queryFn: () => api.get('/wearables/fatigue').then((r) => r.data),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const userInitials = user?.display_name
    ? user.display_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'FG'

  const fatigueLevel = fatigueQuery.data?.fatigue_level as string | undefined
  const recoveryStyle =
    fatigueLevel === 'RECOVERY'
      ? 'bg-error-container/80 text-on-error-container border-on-error/30'
      : fatigueLevel === 'REDUCED'
      ? 'bg-warning-container/80 text-on-warning-container border-warning/30'
      : 'bg-secondary-container/70 text-on-secondary-container border-secondary/30'

  const recoveryDot =
    fatigueLevel === 'RECOVERY'
      ? 'bg-on-error'
      : fatigueLevel === 'REDUCED'
      ? 'bg-warning'
      : 'bg-secondary'

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B0D14] text-on-surface font-body text-body-md antialiased selection:bg-[#93D5FF]/30 selection:text-white">
      {/* Left Navigation Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Container with subtle atmospheric glows */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-[#0D1017]">
        {/* Ambient radial light streaks */}
        <div
          className="pointer-events-none absolute -top-40 right-1/4 w-[520px] h-[520px] rounded-full bg-[#38BDF8]/[0.06] blur-[120px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-44 -left-24 w-[460px] h-[460px] rounded-full bg-[#F5C1A0]/[0.05] blur-[120px]"
          aria-hidden="true"
        />

        {/* Top Floating Glass Header */}
        <header className="h-16 shrink-0 px-4 md:px-6 flex items-center justify-between border-b border-white/[0.06] bg-[#0F121A]/80 backdrop-blur-xl z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-on-surface-variant hover:text-white hover:bg-white/[0.06]"
              aria-label="Open menu"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">menu</span>
            </button>

            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.07]">
              <span
                className="w-2 h-2 rounded-full bg-[#93D5FF] shadow-[0_0_8px_rgba(147,213,255,0.75)] animate-pulse"
                aria-hidden="true"
              />
              <span className="text-[12px] text-[#B7C0D1] font-medium">
                FitGenius Telemetry
              </span>
            </div>

            {fatigueLevel ? (
              <Link
                to="/wearables"
                className={`hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[12px] font-medium transition-opacity hover:opacity-90 ${recoveryStyle}`}
                title="View wearable recovery telemetry"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${recoveryDot}`} aria-hidden="true" />
                <span>Recovery: {fatigueLevel}</span>
              </Link>
            ) : (
              <Link
                to="/wearables"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.07] text-[12px] text-[#A2ACBE] hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-sm text-[#93D5FF]" aria-hidden="true">
                  vital_signs
                </span>
                <span>Connect wearable</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5 md:gap-3">
            <Link
              to="/workout/recommend"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-[#93D5FF] to-[#5CE1E6] text-[#0D131E] font-semibold text-[13px] shadow-[0_4px_18px_rgba(147,213,255,0.28)] hover:brightness-110 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-base font-bold" aria-hidden="true">add</span>
              <span className="hidden sm:inline">Log Workout</span>
            </Link>

            <NotificationBell />

            {/* User Profile Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-all"
              >
                <div
                  className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#93D5FF] via-[#4EDEA3] to-[#F7C7AB] flex items-center justify-center font-bold text-xs text-[#0D131E] shadow-sm"
                  aria-hidden="true"
                >
                  {userInitials}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-[13px] text-white font-semibold leading-none max-w-[130px] truncate">
                    {user?.display_name || 'Athlete'}
                  </span>
                  <span className="text-[10px] text-[#8E98AB] leading-none mt-1 uppercase tracking-wider">
                    {user?.role === 'admin' ? 'Admin' : 'Member'}
                  </span>
                </div>
                <span className="material-symbols-outlined text-base text-[#8E98AB] hidden md:inline" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="User account actions"
                  className="absolute right-0 mt-2 w-52 rounded-2xl bg-[#161923] border border-white/[0.1] shadow-2xl p-1.5 z-50"
                >
                  <Link
                    role="menuitem"
                    to="/settings/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-body-md text-on-surface hover:bg-white/[0.06] transition-colors"
                  >
                    <span className="material-symbols-outlined text-base text-[#93D5FF]" aria-hidden="true">person</span>
                    <span>Profile &amp; Goals</span>
                  </Link>
                  <Link
                    role="menuitem"
                    to="/settings/accessibility"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-body-md text-on-surface hover:bg-white/[0.06] transition-colors"
                  >
                    <span className="material-symbols-outlined text-base text-secondary" aria-hidden="true">accessibility_new</span>
                    <span>Accessibility</span>
                  </Link>
                  <div className="my-1 border-t border-white/[0.08]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      logout()
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-body-md text-on-error hover:bg-error-container/50 transition-colors text-left"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">logout</span>
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Canvas */}
        <main id="main-content" className="relative z-10 flex-1 overflow-y-auto px-4 md:px-6 lg:px-7 py-5 pb-24 lg:pb-8">
          <div className="max-w-[1520px] mx-auto">
            <Outlet />
          </div>
        </main>

        {/* Mobile Sticky Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-[#11141D]/95 backdrop-blur-xl border-t border-white/[0.08] z-40 px-2 flex items-center justify-around"
        >
          {MOBILE_TABS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1.5 px-2.5 rounded-lg transition-colors ${
                  isActive ? 'text-[#93D5FF] font-semibold' : 'text-[#8E98AB] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className="material-symbols-outlined text-xl"
                    style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="text-[11px] font-medium leading-none">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <ToastContainer />
    </div>
  )
}
