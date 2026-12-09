import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import BranchedMenu, { type BranchedMenuItem } from '@/components/ui/BranchedMenu'
import {
  Accessibility,
  Activity,
  BarChart3,
  Brain,
  Cable,
  ChevronLeft,
  ClipboardList,
  Dumbbell,
  Flag,
  LayoutDashboard,
  LogOut,
  Medal,
  PersonStanding,
  Settings,
  Shield,
  Trophy,
  UtensilsCrossed,
  Users,
  Watch,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'

interface SidebarProps {
  isOpen?: boolean
  onClose?: () => void
}

interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  exact?: boolean
  dot?: boolean
}

const PRIMARY_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, exact: true },
  { label: 'Workouts', to: '/workout/recommend', icon: Dumbbell },
  { label: 'Pose Tracker', to: '/workout/pose', icon: PersonStanding, dot: true },
  { label: 'Nutrition', to: '/nutrition', icon: UtensilsCrossed },
  { label: 'Progress', to: '/progress', icon: BarChart3 },
]

const SECONDARY_NAV: NavItem[] = [
  { label: 'Exercises', to: '/exercises', icon: Activity },
  { label: 'AI Coach', to: '/coach', icon: Brain },
  { label: 'Wearables', to: '/wearables', icon: Watch },
  { label: 'Achievements', to: '/achievements', icon: Trophy },
  { label: 'Leaderboard', to: '/leaderboard', icon: Medal },
  { label: 'Challenges', to: '/challenges', icon: Flag },
]

const ADMIN_NAV: NavItem[] = [
  { label: 'Admin Dashboard', to: '/admin', icon: Shield, exact: true },
  { label: 'Manage Users', to: '/admin/users', icon: Users },
  { label: 'Manage Exercises', to: '/admin/exercises', icon: ClipboardList },
  { label: 'Manage Challenges', to: '/admin/challenges', icon: Flag },
]

const SETTINGS_NAV: NavItem[] = [
  { label: 'Accessibility', to: '/settings/accessibility', icon: Accessibility },
  { label: 'Integrations', to: '/settings/integrations', icon: Cable },
  { label: 'Settings', to: '/settings/profile', icon: Settings },
]

function toBranchChildren(items: NavItem[]) {
  return items.map((item) => {
    const Icon = item.icon
    return {
      value: item.to,
      label: item.label,
      icon: <Icon className="h-[16px] w-[16px]" strokeWidth={1.9} />,
      badge: item.dot ? (
        <span
          className="h-2 w-2 rounded-full bg-[#4EDEA3] shadow-[0_0_10px_rgba(78,222,163,.75)]"
          aria-label="Pose tracking available"
          title="Pose tracking available"
        />
      ) : undefined,
    }
  })
}

function resolveActiveNavPath(pathname: string): string {
  if (pathname.startsWith('/workout/pose')) return '/workout/pose'
  if (pathname.startsWith('/workout/')) return '/workout/recommend'
  if (pathname.startsWith('/exercises')) return '/exercises'
  if (pathname.startsWith('/nutrition')) return '/nutrition'
  if (pathname.startsWith('/settings/accessibility')) return '/settings/accessibility'
  if (pathname.startsWith('/settings/integrations')) return '/settings/integrations'
  if (pathname.startsWith('/settings')) return '/settings/profile'
  for (const item of [...PRIMARY_NAV, ...SECONDARY_NAV, ...ADMIN_NAV]) {
    if (item.exact ? pathname === item.to : pathname.startsWith(item.to)) {
      return item.to
    }
  }
  return pathname
}

function SidebarLinks({
  items,
  collapsed,
  onNavigate,
}: {
  items: NavItem[]
  collapsed: boolean
  onNavigate: () => void
}) {
  const reduceMotion = useReducedMotion()

  return (
    <>
      {items.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.exact}
            onClick={onNavigate}
            aria-label={collapsed ? item.label : undefined}
            title={collapsed ? item.label : undefined}
            className={`group relative flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-2xl px-3 text-[13px] font-medium outline-none transition-[color,background-color,transform] duration-200 hover:bg-white/[0.055] focus-visible:ring-2 focus-visible:ring-[#93D5FF]/70 active:scale-[0.98] lg:px-3 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="fitgenius-active-nav"
                    className="absolute inset-0 rounded-2xl border border-[#A1DEFF]/40 bg-gradient-to-r from-[#93D5FF] to-[#5CE1E6] shadow-[0_8px_24px_rgba(82,197,239,0.2)]"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 430, damping: 35 }
                    }
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                    isActive
                      ? 'text-[#0D1724]'
                      : 'text-[#8D99AE] group-hover:text-[#A8DFFF]'
                  }`}
                  strokeWidth={isActive ? 2.4 : 1.9}
                  aria-hidden="true"
                />
                <span
                  className={`relative z-10 min-w-0 flex-1 truncate transition-[opacity,transform,max-width] duration-200 ${
                    isActive ? 'text-[#0D1724] font-semibold' : 'text-[#AAB4C6] group-hover:text-white'
                  } ${collapsed ? 'lg:max-w-0 lg:-translate-x-1 lg:opacity-0' : 'max-w-[170px]'}`}
                >
                  {item.label}
                </span>
                {item.dot && (
                  <span
                    className={`relative z-10 h-2 w-2 shrink-0 rounded-full transition-colors ${
                      isActive ? 'bg-[#0D1724]' : 'bg-[#4EDEA3] shadow-[0_0_10px_rgba(78,222,163,.75)]'
                    } ${collapsed ? 'lg:hidden' : ''}`}
                    aria-label="Pose tracking available"
                    title="Pose tracking available"
                  />
                )}
              </>
            )}
          </NavLink>
        )
      })}
    </>
  )
}

export function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const { user, logout } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [secondaryOpen, setSecondaryOpen] = useState(true)
  const reduceMotion = useReducedMotion()

  const activeRoute = resolveActiveNavPath(location.pathname)
  const isAdmin = user?.role === 'admin'
  const branchedItems = useMemo<BranchedMenuItem[]>(() => {
    const sections: BranchedMenuItem[] = [
      { label: 'Workspace', children: toBranchChildren(PRIMARY_NAV) },
      { label: 'Training & community', children: toBranchChildren(SECONDARY_NAV) },
      { label: 'Account & settings', children: toBranchChildren(SETTINGS_NAV) },
    ]
    if (isAdmin) {
      sections.push({ label: 'Administration', children: toBranchChildren(ADMIN_NAV) })
    }
    return sections
  }, [isAdmin])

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
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const handleLinkClick = () => onClose?.()
  const dbOk = health.data?.checks?.database === 'ok'
  const streakDays: number = progress.data?.current_streak_days ?? 0
  const initials = user?.display_name
    ?.split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'FG'

  return (
    <LayoutGroup id="fitgenius-sidebar">
      <>
        <button
          type="button"
          aria-label="Close navigation menu"
          aria-hidden={!isOpen}
          tabIndex={isOpen ? 0 : -1}
          onClick={onClose}
          className={`fixed inset-0 z-40 bg-[#03060B]/75 backdrop-blur-sm transition-[opacity,visibility] duration-200 motion-reduce:transition-none lg:hidden ${
            isOpen ? 'visible pointer-events-auto opacity-100' : 'invisible pointer-events-none opacity-0'
          }`}
        />

        <motion.aside
          aria-label="Primary navigation"
          initial={false}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1 }}
          className={`fixed inset-y-0 left-0 z-50 flex w-[286px] shrink-0 select-none flex-col border-r border-white/[0.07] bg-[#10141D]/95 p-3.5 shadow-[18px_0_60px_rgba(0,0,0,.28)] backdrop-blur-2xl transition-[width,transform] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] lg:static lg:translate-x-0 lg:shadow-none motion-reduce:transition-none ${
            collapsed ? 'lg:w-[88px]' : 'lg:w-[264px]'
          } ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <div className="mb-3 flex items-center justify-between rounded-[22px] border border-white/[0.08] bg-gradient-to-br from-white/[0.055] to-white/[0.015] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.045)]">
            <Link
              to="/dashboard"
              onClick={handleLinkClick}
              aria-label="FitGenius dashboard"
              className={`group flex min-w-0 items-center gap-3 ${collapsed ? 'lg:mx-auto' : ''}`}
            >
              <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-[15px] bg-gradient-to-br from-[#A8E1FF] via-[#51C7F2] to-[#4EDEA3] text-[#07121C] shadow-[0_8px_26px_rgba(62,196,231,.28)] transition duration-300 group-hover:-rotate-3 group-hover:scale-105">
                <span className="absolute inset-px rounded-[14px] border border-white/25" />
                <Zap className="relative h-[21px] w-[21px] fill-current" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className={`min-w-0 overflow-hidden transition-[max-width,opacity,transform] duration-200 ${collapsed ? 'lg:max-w-0 lg:-translate-x-2 lg:opacity-0' : 'max-w-[170px]'}`}>
                <span className="block truncate font-display text-[16px] font-bold tracking-tight text-white">FitGenius</span>
                <span className="mt-0.5 block truncate text-[10px] font-medium tracking-wide text-[#8995AA]">AI FITNESS &amp; POSE</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={collapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-8 w-8 shrink-0 place-items-center rounded-xl text-[#8995AA] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93D5FF]/70 lg:grid"
            >
              <ChevronLeft className={`h-4 w-4 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-[#8995AA] transition hover:bg-white/[0.08] hover:text-white lg:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-0.5">
            {collapsed ? (
              <>
                <nav aria-label="Main navigation" className="flex flex-col gap-1">
                  <SidebarLinks items={PRIMARY_NAV} collapsed={collapsed} onNavigate={handleLinkClick} />
                </nav>

                <section className="border-t border-white/[0.07] pt-3">
                  <button
                    type="button"
                    onClick={() => setSecondaryOpen((value) => !value)}
                    aria-expanded={secondaryOpen}
                    aria-controls="training-navigation"
                    title="Training & community"
                    className="group flex min-h-9 w-full items-center justify-center rounded-xl px-0 text-left text-[10px] font-semibold uppercase tracking-[.15em] text-[#77849A] transition hover:bg-white/[0.04] hover:text-white"
                  >
                    <Dumbbell className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <AnimatePresence initial={false}>
                    {secondaryOpen && (
                      <motion.nav
                        id="training-navigation"
                        aria-label="Training and community navigation"
                        initial={reduceMotion ? false : { height: 0, opacity: 0, y: -4 }}
                        animate={{ height: 'auto', opacity: 1, y: 0 }}
                        exit={{ height: 0, opacity: 0, y: -4 }}
                        transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
                        className="mt-1 flex flex-col gap-1 overflow-hidden"
                      >
                        <SidebarLinks items={SECONDARY_NAV} collapsed={collapsed} onNavigate={handleLinkClick} />
                      </motion.nav>
                    )}
                  </AnimatePresence>
                </section>

                {user?.role === 'admin' && (
                  <section className="border-t border-white/[0.07] pt-3">
                    <SidebarLinks items={ADMIN_NAV} collapsed={collapsed} onNavigate={handleLinkClick} />
                  </section>
                )}
              </>
            ) : (
              <div className="px-1">
                <BranchedMenu
                  ariaLabel="Workspace navigation"
                  items={branchedItems}
                  defaultOpen={[0, 1, 2, 3]}
                  activeValue={activeRoute}
                  onSelect={(value) => {
                    handleLinkClick()
                    navigate(value)
                  }}
                  color="#D8E0EE"
                  accentColor="#93D5FF"
                  lineColor="#273145"
                  width={236}
                  rowHeight={36}
                  indent={36}
                  trunk={13}
                  radius={10}
                  lineWidth={1.6}
                  fontSize={13.5}
                  drawDuration={350}
                  foldDuration={280}
                />
              </div>
            )}
          </div>

          <div className="mt-3 flex shrink-0 flex-col gap-1.5 border-t border-white/[0.07] pt-3">
            <Link
              to="/challenges"
              onClick={handleLinkClick}
              title={collapsed ? `${streakDays}-day training streak` : undefined}
              className={`group relative mb-1 flex min-h-[62px] items-center gap-3 overflow-hidden rounded-[19px] border border-amber-200/[0.12] bg-gradient-to-br from-[#30271F] via-[#201D1B] to-[#171B23] px-3 transition duration-200 hover:border-amber-200/35 hover:shadow-[0_8px_26px_rgba(245,158,11,.1)] ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
            >
              <span className="absolute -right-5 -top-8 h-20 w-20 rounded-full bg-amber-300/[0.08] blur-2xl transition group-hover:bg-amber-300/[0.16]" />
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-[13px] bg-amber-300/[0.14] text-amber-300">
                <Zap className="h-[18px] w-[18px] fill-current" aria-hidden="true" />
              </span>
              <span className={`relative min-w-0 flex-1 transition-[max-width,opacity] duration-200 ${collapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-[175px]'}`}>
                <span className="block truncate text-[12px] font-semibold text-white">Stay consistent</span>
                <span className="mt-0.5 block truncate text-[10.5px] text-[#A9B0BE]">
                  {streakDays > 0 ? `${streakDays}-day training streak` : 'Start a new streak today'}
                </span>
              </span>
              <span
                className={`relative h-2 w-2 shrink-0 rounded-full ${dbOk ? 'bg-[#4EDEA3] shadow-[0_0_10px_rgba(78,222,163,.8)]' : 'bg-[#667085]'} ${collapsed ? 'lg:hidden' : ''}`}
                title={dbOk ? 'Database connected' : 'Database status unavailable'}
                aria-label={dbOk ? 'Database connected' : 'Database status unavailable'}
              />
            </Link>

            <nav aria-label="Settings navigation" className="flex flex-col gap-1">
              {collapsed && (
                <SidebarLinks items={SETTINGS_NAV} collapsed={collapsed} onNavigate={handleLinkClick} />
              )}
              <button
                type="button"
                onClick={logout}
                aria-label={collapsed ? 'Log out' : undefined}
                title={collapsed ? 'Log out' : undefined}
                className={`group flex min-h-10 w-full items-center gap-3 rounded-2xl px-3 text-left text-[13px] font-medium text-[#96A0B2] outline-none transition hover:bg-rose-400/[0.09] hover:text-rose-200 focus-visible:ring-2 focus-visible:ring-rose-300/60 active:scale-[0.98] ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
              >
                <LogOut className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                <span className={`truncate transition-[max-width,opacity] duration-200 ${collapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-[170px]'}`}>Log out</span>
              </button>
            </nav>

            <div className={`mt-1 flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-2 ${collapsed ? 'lg:justify-center lg:px-1' : ''}`}>
              <Link
                to="/settings/profile"
                onClick={handleLinkClick}
                aria-label={`Open ${user?.display_name || 'athlete'} profile`}
                title={collapsed ? user?.display_name || 'Athlete profile' : undefined}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#93D5FF] via-[#66D5DE] to-[#4EDEA3] text-[11px] font-bold text-[#0D1724] shadow-[0_0_18px_rgba(93,208,225,.16)] transition duration-200 hover:scale-105"
              >
                {initials}
              </Link>
              <span className={`min-w-0 flex-1 transition-[max-width,opacity] duration-200 ${collapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-[170px]'}`}>
                <span className="block truncate text-[11.5px] font-semibold text-white">{user?.display_name || 'Athlete'}</span>
                <span className="mt-0.5 block truncate text-[9px] font-medium uppercase tracking-[.15em] text-[#77849A]">
                  {user?.role === 'admin' ? 'Administrator' : 'Member'}
                </span>
              </span>
            </div>
          </div>
        </motion.aside>
      </>
    </LayoutGroup>
  )
}
