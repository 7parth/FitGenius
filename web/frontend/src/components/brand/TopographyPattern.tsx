import { useId } from 'react'
import { cn } from '@/lib/utils'

interface TopographyAccentProps {
  className?: string
  tone?: 'copper' | 'muted' | 'dark'
  opacity?: number
}

/**
 * Subtle editorial topographic contour lines derived from the FitGenius visual motif.
 * Intended for restrained accents in headers, auth cards, and dark editorial panels.
 */
export function TopographyPattern({
  className,
  tone = 'copper',
  opacity = 0.24,
}: TopographyAccentProps) {
  const patternId = useId().replace(/:/g, '')
  const stroke =
    tone === 'copper'
      ? '#D97850'
      : tone === 'dark'
        ? '#F8F6F0'
        : '#68645F'

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('pointer-events-none select-none absolute inset-0 h-full w-full', className)}
      style={{ opacity }}
    >
      <defs>
        <pattern id={patternId} width="320" height="240" patternUnits="userSpaceOnUse">
          <path
            d="M-20 45 C45 12, 105 88, 178 46 C242 10, 286 58, 340 34"
            fill="none"
            stroke={stroke}
            strokeWidth="0.9"
          />
          <path
            d="M-20 78 C52 46, 112 118, 186 78 C248 44, 294 86, 340 66"
            fill="none"
            stroke={stroke}
            strokeWidth="0.85"
          />
          <path
            d="M-20 116 C64 88, 122 152, 198 112 C258 80, 296 118, 340 98"
            fill="none"
            stroke={stroke}
            strokeWidth="0.8"
          />
          <path
            d="M-20 156 C62 134, 134 188, 212 148 C268 120, 302 152, 340 134"
            fill="none"
            stroke={stroke}
            strokeWidth="0.75"
          />
          <path
            d="M-20 198 C68 178, 144 222, 224 188 C276 165, 308 188, 340 176"
            fill="none"
            stroke={stroke}
            strokeWidth="0.75"
          />
          <path
            d="M68 134 C96 106, 152 112, 162 146 C172 178, 120 202, 82 184 C52 170, 44 156, 68 134 Z"
            fill="none"
            stroke={stroke}
            strokeWidth="0.75"
          />
          <path
            d="M214 38 C236 18, 282 26, 288 54 C294 82, 252 96, 224 80 C200 66, 196 54, 214 38 Z"
            fill="none"
            stroke={stroke}
            strokeWidth="0.75"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  )
}

export default TopographyPattern
