import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (secs === 0) return `${mins}m`
  return `${mins}m ${secs}s`
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (mins === 0) return `${hours}h`
  return `${hours}h ${mins}m`
}

export function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(new Date(dateStr))
}

export function formatRelativeTime(dateStr: string): string {
  const now = new Date()
  const date = new Date(dateStr)
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return formatDate(dateStr)
}

export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ')
}

export function difficultyColor(difficulty: string): string {
  switch (difficulty) {
    case 'beginner': return 'text-[#2F5D4A]'
    case 'intermediate': return 'text-[#BE603D]'
    case 'advanced': return 'text-[#A63A32]'
    default: return 'text-[#68645F]'
  }
}

export function difficultyBadgeClass(difficulty: string): string {
  switch (difficulty) {
    case 'beginner': return 'badge-success'
    case 'intermediate': return 'badge-warning'
    case 'advanced': return 'badge-danger'
    default: return 'badge-neutral'
  }
}

export function categoryColor(category: string): string {
  const colors: Record<string, string> = {
    strength: 'text-[#2F4858]',
    cardio: 'text-[#BE603D]',
    flexibility: 'text-[#68645F]',
    balance: 'text-[#171717]',
    rehabilitation: 'text-[#2F5D4A]',
  }
  return colors[category] || 'text-[#68645F]'
}

export function badgeTierColor(tier: string): string {
  switch (tier) {
    case 'bronze': return 'text-[#68645F] bg-[#F1EEE6] border-[#DED9D0]'
    case 'silver': return 'text-[#171717] bg-[#EBE6DC] border-[#DED9D0]'
    case 'gold': return 'text-[#7A4F17] bg-[#F7ECD9] border-[#B7792B]/40'
    case 'platinum': return 'text-[#2F4858] bg-[#E8ECEF] border-[#2F4858]/30'
    default: return 'text-[#68645F] bg-[#F1EEE6] border-[#DED9D0]'
  }
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? `${count} ${singular}` : `${count} ${plural || singular + 's'}`
}

/**
 * Formats a Date into YYYY-MM-DD in the user's local calendar timezone
 * (unlike `.toISOString().slice(0, 10)` which converts to UTC first).
 */
export function getLocalIsoDate(dt: Date = new Date()): string {
  const year = dt.getFullYear()
  const month = String(dt.getMonth() + 1).padStart(2, '0')
  const day = String(dt.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Shifts a YYYY-MM-DD calendar date by `deltaDays` in local time without UTC drift.
 */
export function shiftLocalIsoDate(iso: string, deltaDays: number): string {
  const dt = new Date(`${iso}T00:00:00`)
  dt.setDate(dt.getDate() + deltaDays)
  return getLocalIsoDate(dt)
}
