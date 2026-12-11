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
  type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'
import { BrandLogo, BrandMark } from '@/components/brand/BrandLogo'
import { TopographyPattern } from '@/components/brand/TopographyPattern'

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
          className="h-2 w-2 rounded-full bg-[#2F5D4A]"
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
            className={`group relative flex min-h-10 w-full items-center gap-3 overflow-hidden rounded-[4px] px-3 text-[13px] font-medium outline-none transition-colors duration-150 hover:bg-[#DED9D0]/60 focus-visible:ring-2 focus-visible:ring-[#D97850] lg:px-3 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="fitgenius-active-nav"
                    className="absolute inset-0 rounded-[4px] border-l-2 border-[#D97850] bg-[#F8F6F0]"
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 430, damping: 35 }
                    }
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 h-[18px] w-[18px] shrink-0 transition-colors duration-150 ${
                    isActive
                      ? 'text-[#171717]'
                      : 'text-[#68645F] group-hover:text-[#171717]'
                  }`}
                  strokeWidth={isActive ? 2.2 : 1.8}
                  aria-hidden="true"
                />
                <span
                  className={`relative z-10 min-w-0 flex-1 truncate transition-[opacity,transform,max-width] duration-150 ${
                    isActive ? 'text-[#171717] font-semibold' : 'text-[#68645F] group-hover:text-[#171717]'
                  } ${collapsed ? 'lg:max-w-0 lg:-translate-x-1 lg:opacity-0' : 'max-w-[170px]'}`}
                >
                  {item.label}
                </span>
                {item.dot && (
                  <span
                    className={`relative z-10 h-2 w-2 shrink-0 rounded-full transition-colors ${
                      isActive ? 'bg-[#D97850]' : 'bg-[#2F5D4A]'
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
          className={`fixed inset-0 z-40 bg-[#191919]/45 backdrop-blur-[2px] transition-[opacity,visibility] duration-200 motion-reduce:transition-none lg:hidden ${
            isOpen ? 'visible pointer-events-auto opacity-100' : 'invisible pointer-events-none opacity-0'
          }`}
        />

        <motion.aside
          aria-label="Primary navigation"
          initial={false}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1 }}
          className={`fixed inset-y-0 left-0 z-50 flex w-[286px] shrink-0 select-none flex-col border-r border-[#DED9D0] bg-[#F1EEE6] p-3.5 transition-[width,transform] duration-200 lg:static lg:translate-x-0 motion-reduce:transition-none ${
            collapsed ? 'lg:w-[88px]' : 'lg:w-[264px]'
          } ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <div className="mb-3 flex items-center justify-between gap-2 rounded-[6px] border border-[#DED9D0] bg-[#F8F6F0] px-2.5 py-2.5">
            <Link
              to="/dashboard"
              onClick={handleLinkClick}
              aria-label="FitGenius dashboard"
              className={`group flex min-w-0 items-center ${collapsed ? 'lg:mx-auto' : ''}`}
            >
              {collapsed ? (
                <BrandMark theme="tile" className="h-9 w-9 transition-transform group-hover:scale-[1.03]" />
              ) : (
                <BrandLogo theme="light" size="sm" />
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={collapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-7 w-7 shrink-0 place-items-center rounded-[4px] text-[#68645F] transition hover:bg-[#DED9D0]/60 hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97850] lg:grid"
            >
              <ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] text-[#68645F] transition hover:bg-[#DED9D0]/60 hover:text-[#171717] lg:hidden"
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

                <section className="border-t border-[#DED9D0] pt-3">
                  <button
                    type="button"
                    onClick={() => setSecondaryOpen((value) => !value)}
                    aria-expanded={secondaryOpen}
                    aria-controls="training-navigation"
                    title="Training & community"
                    className="group flex min-h-9 w-full items-center justify-center rounded-[4px] px-0 text-left text-[10px] font-mono font-semibold uppercase tracking-[.15em] text-[#68645F] transition hover:bg-[#DED9D0]/60 hover:text-[#171717]"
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
                        transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
                        className="mt-1 flex flex-col gap-1 overflow-hidden"
                      >
                        <SidebarLinks items={SECONDARY_NAV} collapsed={collapsed} onNavigate={handleLinkClick} />
                      </motion.nav>
                    )}
                  </AnimatePresence>
                </section>

                {user?.role === 'admin' && (
                  <section className="border-t border-[#DED9D0] pt-3">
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
                  color="#68645F"
                  accentColor="#D97850"
                  lineColor="#DED9D0"
                  width={236}
                  rowHeight={36}
                  indent={36}
                  trunk={13}
                  radius={6}
                  lineWidth={1.5}
                  fontSize={13.5}
                  drawDuration={220}
                  foldDuration={200}
                />
              </div>
            )}
          </div>

          <div className="mt-3 flex shrink-0 flex-col gap-1.5 border-t border-[#DED9D0] pt-3">
            <Link
              to="/challenges"
              onClick={handleLinkClick}
              title={collapsed ? `${streakDays}-day training streak` : undefined}
              className={`group relative mb-1 flex min-h-[60px] items-center gap-3 overflow-hidden rounded-[6px] border border-[#191919] bg-[#191919] px-3 text-[#F8F6F0] transition-colors duration-150 hover:bg-[#2A2927] ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
            >
              <TopographyPattern tone="copper" opacity={0.14} className="absolute inset-0 h-full w-full" />
              <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-[4px] bg-[#D97850]/15 border border-[#D97850]/30">
                <BrandMark theme="dark" className="h-5 w-5" />
              </span>
              <span className={`relative min-w-0 flex-1 transition-[max-width,opacity] duration-150 ${collapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-[175px]'}`}>
                <span className="block truncate text-[12px] font-semibold text-[#F8F6F0]">Stay consistent</span>
                <span className="mt-0.5 block truncate font-mono text-[10.5px] text-[#DED9D0]/80">
                  {streakDays > 0 ? `${streakDays}-day training streak` : 'Start a new streak today'}
                </span>
              </span>
              <span
                className={`relative h-2 w-2 shrink-0 rounded-full ${dbOk ? 'bg-[#2F5D4A]' : 'bg-[#68645F]'} ${collapsed ? 'lg:hidden' : ''}`}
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
                className={`group flex min-h-10 w-full items-center gap-3 rounded-[4px] px-3 text-left text-[13px] font-medium text-[#68645F] outline-none transition hover:bg-[#F6E2DF] hover:text-[#7A231D] focus-visible:ring-2 focus-visible:ring-[#A63A32] ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
              >
                <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className={`truncate transition-[max-width,opacity] duration-150 ${collapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-[170px]'}`}>Log out</span>
              </button>
            </nav>

            <div className={`mt-1 flex items-center gap-2.5 rounded-[6px] border border-[#DED9D0] bg-[#F8F6F0] p-2 ${collapsed ? 'lg:justify-center lg:px-1' : ''}`}>
              <Link
                to="/settings/profile"
                onClick={handleLinkClick}
                aria-label={`Open ${user?.display_name || 'athlete'} profile`}
                title={collapsed ? user?.display_name || 'Athlete profile' : undefined}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] bg-[#191919] font-mono text-[11px] font-bold text-[#F8F6F0] transition-colors hover:bg-[#2A2927]"
              >
                {initials}
              </Link>
              <span className={`min-w-0 flex-1 transition-[max-width,opacity] duration-150 ${collapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-[170px]'}`}>
                <span className="block truncate text-[12px] font-semibold text-[#171717]">{user?.display_name || 'Athlete'}</span>
                <span className="mt-0.5 block truncate font-mono text-[9.5px] font-medium uppercase tracking-[.12em] text-[#68645F]">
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
