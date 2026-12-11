import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import api, { getErrorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { toast } from '@/components/ui/Toast'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import type { AuthResponse } from '@/types'

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
})
type FormData = z.infer<typeof schema>

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [showPassword, setShowPassword] = useState(false)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema)
  })

  const onSubmit = async (data: FormData) => {
    try {
      const res = await api.post<AuthResponse>('/auth/login', data)
      setAuth(res.data.user, res.data.access_token, res.data.refresh_token)
      navigate(res.data.user.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="animate-fade-in text-[#1C1B1B]">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-[#141413] font-display tracking-tight">Authenticate Operator</h1>
        <p className="text-[#464742] text-sm mt-1">Sign in to initialize continuous biometric telemetry</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="block text-xs font-mono text-[#464742] uppercase tracking-[0.05em] mb-1.5">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className={`w-full px-3.5 py-2.5 rounded-[4px] bg-[#FAF9F5] border text-sm text-[#1C1B1B] placeholder:text-[#87867F] transition-colors focus:outline-none ${
              errors.email ? 'border-[#BA1A1A] focus:border-[#BA1A1A]' : 'border-[#C7C7C0] focus:border-[#D97757] focus:ring-1 focus:ring-[#D97757]'
            }`}
            placeholder="you@example.com"
            aria-describedby={errors.email ? 'email-error' : undefined}
            aria-invalid={!!errors.email}
            {...register('email')}
          />
          {errors.email && (
            <p id="email-error" className="text-xs text-[#BA1A1A] mt-1" role="alert">{errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="password" className="block text-xs font-mono text-[#464742] uppercase tracking-[0.05em]">
              Password
            </label>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className={`w-full px-3.5 py-2.5 rounded-[4px] bg-[#FAF9F5] border text-sm text-[#1C1B1B] placeholder:text-[#87867F] pr-10 transition-colors focus:outline-none ${
                errors.password ? 'border-[#BA1A1A] focus:border-[#BA1A1A]' : 'border-[#C7C7C0] focus:border-[#D97757] focus:ring-1 focus:ring-[#D97757]'
              }`}
              placeholder="••••••••"
              aria-describedby={errors.password ? 'password-error' : undefined}
              aria-invalid={!!errors.password}
              {...register('password')}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E5F5C] hover:text-[#141413] transition-colors"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide characters' : 'Show characters'}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <p id="password-error" className="text-xs text-[#BA1A1A] mt-1" role="alert">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 px-4 rounded-[2px] bg-[#141413] hover:bg-[#313030] text-white font-semibold text-sm tracking-wide transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          aria-busy={isSubmitting}
        >
          {isSubmitting ? (
            <LoadingSpinner size="sm" className="border-white" />
          ) : (
            <>
              <LogIn className="w-4 h-4 text-[#D97757]" aria-hidden="true" />
              <span>Sign In to Telemetry Engine</span>
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[#5E5F5C]">
        Don&apos;t have an active bio-profile?{' '}
        <Link to="/register" className="text-[#141413] underline decoration-[#D97757] underline-offset-4 font-semibold">
          Initialize Access
        </Link>
      </p>
    </div>
  )
}
