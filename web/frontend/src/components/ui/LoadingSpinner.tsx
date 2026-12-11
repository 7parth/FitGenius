import { cn } from '@/lib/utils'
import { BrandMark } from '@/components/brand/BrandLogo'

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-10 w-10 border-[2.5px]',
}

export function LoadingSpinner({ size = 'md', className }: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        'animate-spin rounded-full border-[#171717] border-t-[#D97850]',
        sizes[size],
        className
      )}
    />
  )
}

export function PageLoader({ message = 'Loading…' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[220px] gap-4" role="status">
      <div className="relative flex items-center justify-center">
        <BrandMark theme="light" className="h-9 w-9" />
      </div>
      <div className="flex items-center gap-2.5">
        <LoadingSpinner size="sm" />
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#68645F]">{message}</p>
      </div>
    </div>
  )
}
