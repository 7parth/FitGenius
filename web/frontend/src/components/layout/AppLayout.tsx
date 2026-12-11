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
      ? 'bg-[#FFDAD6] text-[#93000A] border-[#BA1A1A]/35'
      : fatigueLevel === 'REDUCED'
      ? 'bg-[#FEF3C7] text-[#78350F] border-[#F59E0B]/40'
      : 'bg-[#E8F2EC] text-[#2D6A4F] border-[#2D6A4F]/30'

  const recoveryDot =
    fatigueLevel === 'RECOVERY'
      ? 'bg-[#BA1A1A]'
      : fatigueLevel === 'REDUCED'
      ? 'bg-[#F59E0B]'
      : 'bg-[#10B981]'

  return (
    <div className="flex h-screen overflow-hidden bg-[#FAF9F5] text-[#1C1B1B] font-body text-body-md antialiased selection:bg-[#D97757]/20 selection:text-[#141413]">
      {/* Left Navigation Sidebar */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-[#FAF9F5]">
        {/* Top Editorial Navigation Header */}
        <header className="h-16 shrink-0 px-4 md:px-6 flex items-center justify-between border-b border-[#E8E6DC] bg-[#FAF9F5] z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-[4px] text-[#5E5F5C] hover:text-[#141413] hover:bg-[#F0EEE6] transition-colors"
              aria-label="Open menu"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">menu</span>
            </button>

            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-[4px] bg-[#F7F3F2] border border-[#E8E6DC]">
              <span
                className="w-2 h-2 rounded-full bg-[#10B981]"
                aria-hidden="true"
              />
              <span className="font-mono text-[12px] tracking-[0.04em] text-[#464742] font-medium">
                FitGenius Telemetry
              </span>
            </div>

            {fatigueLevel ? (
              <Link
                to="/wearables"
                className={`hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-[4px] border font-mono text-[12px] font-medium transition-colors hover:opacity-90 ${recoveryStyle}`}
                title="View wearable recovery telemetry"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${recoveryDot}`} aria-hidden="true" />
                <span>Recovery: {fatigueLevel}</span>
              </Link>
            ) : (
              <Link
                to="/wearables"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-[#F7F3F2] border border-[#E8E6DC] font-mono text-[12px] text-[#5E5F5C] hover:text-[#141413] hover:border-[#C7C7C0] transition-colors"
              >
                <span className="material-symbols-outlined text-sm text-[#D97757]" aria-hidden="true">
                  vital_signs
                </span>
                <span>Connect wearable</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5 md:gap-3">
            <Link
              to="/workout/recommend"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#141413] text-white font-semibold text-[13px] hover:bg-[#313030] transition-colors"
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
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-[4px] bg-[#FDF8F7] hover:bg-[#F0EEE6] border border-[#C7C7C0] transition-colors"
              >
                <div
                  className="w-7 h-7 rounded-[2px] bg-[#141413] flex items-center justify-center font-mono font-semibold text-xs text-white"
                  aria-hidden="true"
                >
                  {userInitials}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-[13px] text-[#1C1B1B] font-semibold leading-none max-w-[130px] truncate">
                    {user?.display_name || 'Athlete'}
                  </span>
                  <span className="text-[10px] font-mono text-[#87867F] leading-none mt-1 uppercase tracking-wider">
                    {user?.role === 'admin' ? 'Admin' : 'Member'}
                  </span>
                </div>
                <span className="material-symbols-outlined text-base text-[#5E5F5C] hidden md:inline" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="User account actions"
                  className="absolute right-0 mt-2 w-52 rounded-[6px] bg-[#FAF9F5] border border-[#C7C7C0] shadow-[0_8px_20px_-8px_rgba(20,20,19,0.14)] p-1.5 z-50"
                >
                  <Link
                    role="menuitem"
                    to="/settings/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-body-md text-[#1C1B1B] hover:bg-[#F0EEE6] transition-colors"
                  >
                    <span className="material-symbols-outlined text-base text-[#D97757]" aria-hidden="true">person</span>
                    <span>Profile &amp; Goals</span>
                  </Link>
                  <Link
                    role="menuitem"
                    to="/settings/accessibility"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-body-md text-[#1C1B1B] hover:bg-[#F0EEE6] transition-colors"
                  >
                    <span className="material-symbols-outlined text-base text-[#2D6A4F]" aria-hidden="true">accessibility_new</span>
                    <span>Accessibility</span>
                  </Link>
                  <div className="my-1 border-t border-[#E8E6DC]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      logout()
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[4px] text-body-md text-[#BA1A1A] hover:bg-[#FFDAD6] transition-colors text-left"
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
          className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-[#FAF9F5] border-t border-[#E8E6DC] z-40 px-2 flex items-center justify-around"
        >
          {MOBILE_TABS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1.5 px-2.5 border-t-2 transition-colors ${
                  isActive
                    ? 'text-[#141413] font-semibold border-[#D97757]'
                    : 'text-[#5E5F5C] hover:text-[#141413] border-transparent'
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
