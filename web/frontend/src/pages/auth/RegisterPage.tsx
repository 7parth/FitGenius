import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, UserPlus } from 'lucide-react'
import api, { getErrorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { toast } from '@/components/ui/Toast'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import type { AuthResponse } from '@/types'

const schema = z.object({
  display_name: z.string().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().email('Invalid email address'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Must contain at least one number'),
  confirm_password: z.string(),
}).refine((d) => d.password === d.confirm_password, {
  message: "Passwords don't match",
  path: ['confirm_password'],
})
type FormData = z.infer<typeof schema>

export default function RegisterPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [showPassword, setShowPassword] = useState(false)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema)
  })

  const onSubmit = async (data: FormData) => {
    try {
      const res = await api.post<AuthResponse>('/auth/register', {
        display_name: data.display_name,
        email: data.email,
        password: data.password,
      })
      setAuth(res.data.user, res.data.access_token, res.data.refresh_token)
      toast.success('Bio-profile registered! Initializing onboarding calibration...')
      navigate('/onboarding', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="animate-fade-in text-[#171717]">
      <div className="mb-6">
        <span className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#D97850] mb-1">
          Get started
        </span>
        <h1 className="text-3xl font-semibold text-[#171717] font-display tracking-tight">Create your account</h1>
        <p className="text-[#68645F] text-sm mt-1">Join the FitGenius training and wellness platform</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="display_name" className="block text-xs font-mono text-[#68645F] uppercase tracking-[0.06em] mb-1.5">
            Full Name
          </label>
          <input
            id="display_name"
            type="text"
            autoComplete="name"
            className={`w-full px-3.5 py-2.5 rounded-[4px] bg-[#F8F6F0] border text-sm text-[#171717] placeholder:text-[#68645F]/70 transition-colors focus:outline-none ${
              errors.display_name ? 'border-[#A63A32] focus:border-[#A63A32]' : 'border-[#DED9D0] focus:border-[#D97850] focus:ring-1 focus:ring-[#D97850]'
            }`}
            placeholder="Alex Morgan"
            aria-describedby={errors.display_name ? 'name-error' : undefined}
            aria-invalid={!!errors.display_name}
            {...register('display_name')}
          />
          {errors.display_name && (
            <p id="name-error" className="text-xs text-[#A63A32] mt-1" role="alert">{errors.display_name.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="block text-xs font-mono text-[#68645F] uppercase tracking-[0.06em] mb-1.5">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className={`w-full px-3.5 py-2.5 rounded-[4px] bg-[#F8F6F0] border text-sm text-[#171717] placeholder:text-[#68645F]/70 transition-colors focus:outline-none ${
              errors.email ? 'border-[#A63A32] focus:border-[#A63A32]' : 'border-[#DED9D0] focus:border-[#D97850] focus:ring-1 focus:ring-[#D97850]'
            }`}
            placeholder="alex@fitgenius.ai"
            aria-describedby={errors.email ? 'email-error' : undefined}
            aria-invalid={!!errors.email}
            {...register('email')}
          />
          {errors.email && (
            <p id="email-error" className="text-xs text-[#A63A32] mt-1" role="alert">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-mono text-[#68645F] uppercase tracking-[0.06em] mb-1.5">
            Password (min 8 characters, 1 number)
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className={`w-full px-3.5 py-2.5 rounded-[4px] bg-[#F8F6F0] border text-sm text-[#171717] placeholder:text-[#68645F]/70 pr-10 transition-colors focus:outline-none ${
                errors.password ? 'border-[#A63A32] focus:border-[#A63A32]' : 'border-[#DED9D0] focus:border-[#D97850] focus:ring-1 focus:ring-[#D97850]'
              }`}
              placeholder="••••••••"
              aria-describedby={errors.password ? 'password-error' : undefined}
              aria-invalid={!!errors.password}
              {...register('password')}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#68645F] hover:text-[#171717] transition-colors"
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
            <p id="password-error" className="text-xs text-[#A63A32] mt-1" role="alert">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="confirm_password" className="block text-xs font-mono text-[#68645F] uppercase tracking-[0.06em] mb-1.5">
            Confirm Password
          </label>
          <input
            id="confirm_password"
            type="password"
            autoComplete="new-password"
            className={`w-full px-3.5 py-2.5 rounded-[4px] bg-[#F8F6F0] border text-sm text-[#171717] placeholder:text-[#68645F]/70 transition-colors focus:outline-none ${
              errors.confirm_password ? 'border-[#A63A32] focus:border-[#A63A32]' : 'border-[#DED9D0] focus:border-[#D97850] focus:ring-1 focus:ring-[#D97850]'
            }`}
            placeholder="••••••••"
            aria-describedby={errors.confirm_password ? 'confirm-error' : undefined}
            aria-invalid={!!errors.confirm_password}
            {...register('confirm_password')}
          />
          {errors.confirm_password && (
            <p id="confirm-error" className="text-xs text-[#A63A32] mt-1" role="alert">{errors.confirm_password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 px-4 rounded-[2px] bg-[#191919] hover:bg-[#BE603D] text-[#F8F6F0] font-semibold text-sm tracking-wide transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          aria-busy={isSubmitting}
        >
          {isSubmitting ? (
            <LoadingSpinner size="sm" className="border-[#F8F6F0]" />
          ) : (
            <>
              <UserPlus className="w-4 h-4 text-[#D97850]" aria-hidden="true" />
              <span>Create Account</span>
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[#68645F]">
        Already registered?{' '}
        <Link to="/login" className="text-[#171717] underline decoration-[#D97850] hover:decoration-[#BE603D] underline-offset-4 font-semibold">
          Sign in
        </Link>
      </p>
    </div>
  )
}
