import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Suspense, lazy, useMemo } from 'react'
import { useAuthStore } from '@/store/authStore'
import { BrandMark } from '@/components/brand/BrandLogo'
import { TopographyPattern } from '@/components/brand/TopographyPattern'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthLayout } from '@/components/layout/AuthLayout'

import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'

// Lazy-loaded pages
const LandingPage = lazy(() => import('@/pages/landing/LandingPage'))
const OnboardingPage = lazy(() => import('@/pages/onboarding/OnboardingPage'))
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'))
const ExercisesPage = lazy(() => import('@/pages/exercises/ExercisesPage'))
const ExerciseDetailPage = lazy(() => import('@/pages/exercises/ExerciseDetailPage'))
const RecommendationPage = lazy(() => import('@/pages/recommendations/RecommendationPage'))
const WorkoutPlayerPage = lazy(() => import('@/pages/workout/WorkoutPlayerPage'))
const WorkoutSummaryPage = lazy(() => import('@/pages/workout/WorkoutSummaryPage'))
const PoseAnalysisPage = lazy(() => import('@/pages/pose/PoseAnalysisPage'))
const CoachPage = lazy(() => import('@/pages/coach/CoachPage'))
const ProgressPage = lazy(() => import('@/pages/progress/ProgressPage'))
const AchievementsPage = lazy(() => import('@/pages/gamification/AchievementsPage'))
const LeaderboardPage = lazy(() => import('@/pages/gamification/LeaderboardPage'))
const ChallengesPage = lazy(() => import('@/pages/gamification/ChallengesPage'))
const AccessibilitySettingsPage = lazy(() => import('@/pages/settings/AccessibilitySettingsPage'))
const ProfilePage = lazy(() => import('@/pages/settings/ProfilePage'))
const IntegrationsPage = lazy(() => import('@/pages/settings/IntegrationsPage'))
const FoodSourcesPage = lazy(() => import('@/pages/nutrition/FoodSourcesPage'))
const NutritionPage = lazy(() => import('@/pages/nutrition/NutritionPage'))
const WearablePage = lazy(() => import('@/pages/wearables/WearablePage'))
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage'))
const UsersAdminPage = lazy(() => import('@/pages/admin/UsersPage'))
const ExercisesAdminPage = lazy(() => import('@/pages/admin/ExercisesAdminPage'))
const ChallengesAdminPage = lazy(() => import('@/pages/admin/ChallengesAdminPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    }
  }
})

function ProtectedRoute({ children, requiresProfile = false }: { children: React.ReactNode; requiresProfile?: boolean }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore(s => s.user)
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (requiresProfile && user?.onboarding_completed === false && user.role !== 'admin') return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

const PageLoader = () => (
  <div
    className="relative flex h-screen flex-col items-center justify-center gap-4 overflow-hidden bg-[#F8F6F0]"
    role="status"
    aria-label="Loading page"
  >
    <TopographyPattern tone="copper" opacity={0.12} className="absolute inset-0 h-full w-full" />
    <div className="relative z-10 flex flex-col items-center gap-3.5">
      <BrandMark theme="tile" className="h-12 w-12" />
      <div className="flex items-center gap-2.5">
        <LoadingSpinner size="sm" />
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#68645F]">
          Preparing workspace
        </span>
      </div>
    </div>
  </div>
)

export default function App() {
  // The coach and app shell share personal data queries within one signed-in account.
  const accountId = useAuthStore(state => state.user?.id)
  const queryClient = useMemo(createQueryClient, [accountId])
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public landing page */}
            <Route path="/" element={<LandingPage />} />

            {/* Auth routes */}
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            {/* Onboarding (protected but no sidebar) */}
            <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />

            {/* Main app routes */}
            <Route element={<ProtectedRoute requiresProfile><AppLayout /></ProtectedRoute>}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/nutrition/sources" element={<FoodSourcesPage />} />
              <Route path="/nutrition" element={<NutritionPage />} />
              <Route path="/exercises" element={<ExercisesPage />} />
              <Route path="/exercises/:id" element={<ExerciseDetailPage />} />
              <Route path="/workout/recommend" element={<RecommendationPage />} />
              <Route path="/workout/session/:sessionId" element={<WorkoutPlayerPage />} />
              <Route path="/workout/summary/:sessionId" element={<WorkoutSummaryPage />} />
              <Route path="/workout/pose" element={<PoseAnalysisPage />} />
              <Route path="/coach" element={<CoachPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/achievements" element={<AchievementsPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/challenges" element={<ChallengesPage />} />
              <Route path="/wearables" element={<WearablePage />} />
              <Route path="/settings/accessibility" element={<AccessibilitySettingsPage />} />
              <Route path="/settings/profile" element={<ProfilePage />} />
              <Route path="/settings/integrations" element={<IntegrationsPage />} />
            </Route>

            {/* Admin routes */}
            <Route element={<ProtectedRoute><AdminRoute><AppLayout /></AdminRoute></ProtectedRoute>}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/users" element={<UsersAdminPage />} />
              <Route path="/admin/exercises" element={<ExercisesAdminPage />} />
              <Route path="/admin/challenges" element={<ChallengesAdminPage />} />
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
