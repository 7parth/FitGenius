import { useId } from 'react'
import { cn } from '@/lib/utils'

export type BrandTheme = 'light' | 'dark' | 'monochrome' | 'tile'

interface BrandMarkProps {
  theme?: BrandTheme
  showGuides?: boolean
  className?: string
  title?: string
}

/**
 * Vector emblem faithfully derived from the FitGenius brand identity:
 * forward-striding athletic F figure paired with a tapered copper orbital arc.
 */
export function BrandMark({
  theme = 'light',
  showGuides = false,
  className,
  title,
}: BrandMarkProps) {
  const uid = useId().replace(/:/g, '')
  const isTile = theme === 'tile'
  const isDark = theme === 'dark' || isTile
  const figureFill = isDark ? '#F8F6F0' : '#171717'
  const orbitFill = theme === 'monochrome' ? '#171717' : '#D97850'
  const guideStroke = isDark ? 'rgba(248, 246, 240, 0.14)' : 'rgba(23, 23, 23, 0.13)'

  const emblem = (
    <>
      {(showGuides || isTile) && (
        <g aria-hidden="true">
          <circle
            cx="62"
            cy="56"
            r="33"
            fill="none"
            stroke={guideStroke}
            strokeWidth="0.75"
          />
          <circle
            cx="62"
            cy="56"
            r="23"
            fill="none"
            stroke={guideStroke}
            strokeWidth="0.55"
            strokeDasharray="2 3"
          />
          <line
            x1="60"
            y1="10"
            x2="60"
            y2="108"
            stroke={guideStroke}
            strokeWidth="0.6"
          />
          <line
            x1="12"
            y1="56"
            x2="108"
            y2="56"
            stroke={guideStroke}
            strokeWidth="0.6"
          />
        </g>
      )}

      {/* Tapered copper orbital swoop sweeping around the athlete figure */}
      <path
        d="M27.5 89.5 C12.5 72.5 18.5 39.5 46.5 23.5 C67.5 11.5 87.5 12.2 91.5 19.6 C93.8 23.8 89.2 28.8 82.8 31.2 C87.5 26.8 88.2 21.8 84.5 19.2 C76.5 13.8 55.5 19.5 38.5 34.8 C22.5 49.2 18.5 72.5 28.8 88.2 Z"
        fill={orbitFill}
      />

      {/* Athlete head */}
      <circle cx="52.5" cy="30.5" r="5.6" fill={figureFill} />

      {/* Trailing stride / curved torso */}
      <path
        d="M23.5 96.5 C30.5 76.5 36.5 55.5 43.2 44.8 C46.2 40.0 51.5 38.2 55.8 39.4 C50.5 44.2 46.8 51.2 42.2 61.5 C36.8 73.5 30.8 86.2 23.5 96.5 Z"
        fill={figureFill}
      />

      {/* Upper swept F wing */}
      <path
        d="M57.8 36.2 C64.2 31.4 71.5 29.8 81.2 29.8 L98.8 29.8 C94.2 35.8 90.2 39.8 85.2 42.2 L54.6 42.2 C55.6 39.6 56.6 37.6 57.8 36.2 Z"
        fill={figureFill}
      />

      {/* Lower swept F wing & forward leg */}
      <path
        d="M47.8 51.2 C51.2 47.4 55.4 46.2 61.8 46.2 L86.8 46.2 C82.8 52.6 78.6 57.6 73.2 59.8 L56.4 59.8 C52.2 68.5 45.2 80.5 37.6 90.8 C41.2 76.8 44.5 63.2 47.8 51.2 Z"
        fill={figureFill}
      />
    </>
  )

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title && <title id={`mark-${uid}`}>{title}</title>}
      {isTile && (
        <rect
          x="4"
          y="4"
          width="112"
          height="112"
          rx="24"
          fill="#191919"
          stroke="#2E2C29"
          strokeWidth="1.5"
        />
      )}
      {emblem}
    </svg>
  )
}

interface BrandLogoProps {
  theme?: 'light' | 'dark'
  variant?: 'lockup' | 'emblem' | 'pill'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  showTagline?: boolean
  showGuides?: boolean
  className?: string
}

const SIZE_MAP = {
  xs: {
    mark: 'h-7 w-7',
    wordmark: 'text-[1.125rem]',
    star: 'h-[6px] w-[6px] -top-[2px]',
    divider: 'h-5',
    gap: 'gap-2',
    tagline: 'text-[8px]',
  },
  sm: {
    mark: 'h-9 w-9',
    wordmark: 'text-[1.325rem]',
    star: 'h-[7px] w-[7px] -top-[2.5px]',
    divider: 'h-6',
    gap: 'gap-2.5',
    tagline: 'text-[9px]',
  },
  md: {
    mark: 'h-11 w-11',
    wordmark: 'text-[1.7rem]',
    star: 'h-[8.5px] w-[8.5px] -top-[3px]',
    divider: 'h-8',
    gap: 'gap-3',
    tagline: 'text-[10px]',
  },
  lg: {
    mark: 'h-14 w-14',
    wordmark: 'text-[2.25rem]',
    star: 'h-[11px] w-[11px] -top-[4px]',
    divider: 'h-10',
    gap: 'gap-4',
    tagline: 'text-[11px]',
  },
} as const

/**
 * Complete FitGenius Brand Lockup:
 * athletic-F emblem | hairline separator | serif wordmark with copper diamond-star tittle
 * and optional "TRAIN · TRACK · TRANSFORM" subtitle.
 */
export function BrandLogo({
  theme = 'light',
  variant = 'lockup',
  size = 'sm',
  showTagline = false,
  showGuides = false,
  className,
}: BrandLogoProps) {
  const cfg = SIZE_MAP[size]
  const isDark = theme === 'dark' || variant === 'pill'

  if (variant === 'emblem') {
    return (
      <BrandMark
        theme={isDark ? 'dark' : 'light'}
        showGuides={showGuides}
        className={cn(cfg.mark, className)}
        title="FitGenius"
      />
    )
  }

  const textColor = isDark ? 'text-[#F8F6F0]' : 'text-[#171717]'
  const ruleColor = isDark ? 'bg-[#DED9D0]/30' : 'bg-[#DED9D0]'
  const taglineColor = isDark ? 'text-[#DED9D0]/80' : 'text-[#68645F]'

  const content = (
    <span className={cn('inline-flex items-center select-none', cfg.gap, variant !== 'pill' && className)}>
      <BrandMark
        theme={isDark ? 'dark' : 'light'}
        showGuides={showGuides}
        className={cfg.mark}
      />
      <span className={cn('w-px shrink-0', cfg.divider, ruleColor)} aria-hidden="true" />
      <span className="inline-flex flex-col leading-none">
        <span
          className={cn(
            'font-display font-semibold tracking-[-0.02em] leading-none whitespace-nowrap',
            cfg.wordmark,
            textColor,
          )}
        >
          <span className="sr-only">FitGenius</span>
          <span aria-hidden="true">
            FitGen
            <span className="relative inline-block">
              {'\u0131'}
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute left-1/2 -translate-x-1/2',
                  cfg.star,
                )}
              >
                <path
                  d="M8 0.5 L9.9 6.1 L15.5 8 L9.9 9.9 L8 15.5 L6.1 9.9 L0.5 8 L6.1 6.1 Z"
                  fill="#D97850"
                />
              </svg>
            </span>
            us
          </span>
        </span>

        {showTagline && (
          <span
            className={cn(
              'mt-1.5 inline-flex items-center gap-1.5 font-mono uppercase tracking-[0.22em] whitespace-nowrap',
              cfg.tagline,
              taglineColor,
            )}
          >
            <span className={cn('h-px w-3.5', ruleColor)} aria-hidden="true" />
            <span>Train</span>
            <span className="text-[#D97850]" aria-hidden="true">·</span>
            <span>Track</span>
            <span className="text-[#D97850]" aria-hidden="true">·</span>
            <span>Transform</span>
            <span className={cn('h-px w-3.5', ruleColor)} aria-hidden="true" />
          </span>
        )}
      </span>
    </span>
  )

  if (variant === 'pill') {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-[10px] bg-[#191919] px-4 py-2.5 border border-[#2E2C29]',
          className,
        )}
      >
        {content}
      </span>
    )
  }

  return content
}
