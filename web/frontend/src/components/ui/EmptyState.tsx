import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-16 px-4', className)}>
      {Icon && (
        <div className="mb-4 rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-5" aria-hidden="true">
          <Icon className="h-10 w-10 text-[#68645F]" />
        </div>
      )}
      <h3 className="font-display text-xl font-semibold text-[#171717] mb-2">{title}</h3>
      {description && <p className="text-sm text-[#68645F] max-w-sm mb-6">{description}</p>}
      {action}
    </div>
  )
}
