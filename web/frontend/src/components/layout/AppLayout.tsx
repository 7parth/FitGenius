import { useEffect, useRef, useState } from 'react'
import { Outlet, NavLink, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Sidebar } from './Sidebar'
import { NotificationBell } from './NotificationBell'
import { ToastContainer } from '@/components/ui/Toast'
import { BrandMark } from '@/components/brand/BrandLogo'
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
      ? 'bg-[#F6E2DF] text-[#7A231D] border-[#A63A32]/35'
      : fatigueLevel === 'REDUCED'
      ? 'bg-[#F7ECD9] text-[#7A4F17] border-[#B7792B]/40'
      : 'bg-[#E7EFEA] text-[#2F5D4A] border-[#2F5D4A]/30'

  const recoveryDot =
    fatigueLevel === 'RECOVERY'
      ? 'bg-[#A63A32]'
      : fatigueLevel === 'REDUCED'
      ? 'bg-[#B7792B]'
      : 'bg-[#2F5D4A]'

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8F6F0] text-[#171717] font-body text-body-md antialiased selection:bg-[#D97850]/20 selection:text-[#171717]">
      {/* Left Navigation Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-[#F8F6F0]">
        {/* Top Editorial Navigation Header */}
        <header className="h-16 shrink-0 px-4 md:px-6 flex items-center justify-between border-b border-[#DED9D0] bg-[#F8F6F0] z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-[4px] text-[#68645F] hover:text-[#171717] hover:bg-[#F1EEE6] transition-colors"
              aria-label="Open menu"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">menu</span>
            </button>

            <Link
              to="/dashboard"
              className="lg:hidden inline-flex items-center gap-2 shrink-0"
              aria-label="FitGenius dashboard"
            >
              <BrandMark theme="light" className="h-7 w-7" />
              <span className="font-display text-lg font-semibold text-[#171717]">FitGenius</span>
            </Link>

            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-[4px] bg-[#F1EEE6] border border-[#DED9D0]">
              <span
                className="w-2 h-2 rounded-full bg-[#D97850]"
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] tracking-[0.06em] uppercase text-[#68645F] font-medium">
                FitGenius Telemetry
              </span>
            </div>

            {fatigueLevel ? (
              <Link
                to="/wearables"
                className={`hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-[4px] border font-mono text-[11px] uppercase tracking-[0.04em] font-medium transition-colors hover:opacity-90 ${recoveryStyle}`}
                title="View wearable recovery telemetry"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${recoveryDot}`} aria-hidden="true" />
                <span>Recovery: {fatigueLevel}</span>
              </Link>
            ) : (
              <Link
                to="/wearables"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-[#F1EEE6] border border-[#DED9D0] font-mono text-[11px] uppercase tracking-[0.04em] text-[#68645F] hover:text-[#171717] hover:border-[#D97850]/60 transition-colors"
              >
                <span className="material-symbols-outlined text-sm text-[#D97850]" aria-hidden="true">
                  vital_signs
                </span>
                <span>Connect wearable</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5 md:gap-3">
            <Link
              to="/workout/recommend"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#191919] text-[#F8F6F0] font-semibold text-[13px] hover:bg-[#2A2927] transition-all duration-150 hover:-translate-y-[1px]"
            >
              <span className="material-symbols-outlined text-base font-bold text-[#D97850]" aria-hidden="true">add</span>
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
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-[4px] bg-[#FBF9F4] hover:bg-[#F1EEE6] border border-[#DED9D0] transition-colors"
              >
                <div
                  className="w-7 h-7 rounded-[2px] bg-[#191919] flex items-center justify-center font-mono font-semibold text-xs text-[#F8F6F0]"
                  aria-hidden="true"
                >
                  {userInitials}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-[13px] text-[#171717] font-semibold leading-none max-w-[130px] truncate">
                    {user?.display_name || 'Athlete'}
                  </span>
                  <span className="text-[10px] font-mono text-[#68645F] leading-none mt-1 uppercase tracking-wider">
                    {user?.role === 'admin' ? 'Admin' : 'Member'}
                  </span>
                </div>
                <span className="material-symbols-outlined text-base text-[#68645F] hidden md:inline" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="User account actions"
                  className="absolute right-0 mt-2 w-52 rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] shadow-[0_8px_20px_-8px_rgba(23,23,23,0.14)] p-1.5 z-50"
                >
                  <Link
                    role="menuitem"
                    to="/settings/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-body-md text-[#171717] hover:bg-[#F1EEE6] transition-colors"
                  >
                    <span className="material-symbols-outlined text-base text-[#D97850]" aria-hidden="true">person</span>
                    <span>Profile &amp; Goals</span>
                  </Link>
                  <Link
                    role="menuitem"
                    to="/settings/accessibility"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-body-md text-[#171717] hover:bg-[#F1EEE6] transition-colors"
                  >
                    <span className="material-symbols-outlined text-base text-[#2F5D4A]" aria-hidden="true">accessibility_new</span>
                    <span>Accessibility</span>
                  </Link>
                  <div className="my-1 border-t border-[#DED9D0]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      logout()
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-body-md text-[#A63A32] hover:bg-[#F6E2DF] transition-colors text-left"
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
        <main id="main-content" className="relative z-10 flex-1 overflow-y-auto px-4 md:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          <div className="max-w-[1200px] mx-auto">
            <Outlet />
          </div>
        </main>

        {/* Mobile Sticky Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-[#F8F6F0] border-t border-[#DED9D0] z-40 px-2 flex items-center justify-around"
        >
          {MOBILE_TABS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1.5 px-2.5 border-t-2 transition-colors ${
                  isActive
                    ? 'text-[#171717] font-semibold border-[#D97850]'
                    : 'text-[#68645F] hover:text-[#171717] border-transparent'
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
