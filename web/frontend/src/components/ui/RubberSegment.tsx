import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import './RubberSegment.css'

export interface RubberSegmentItem {
  value: string
  label: ReactNode
  icon?: ReactNode
}

export interface RubberSegmentProps {
  items: (string | RubberSegmentItem)[]
  value?: string
  defaultValue?: string
  onChange?: (value: string, index: number) => void
  trackColor?: string
  thumbColor?: string
  textColor?: string
  activeTextColor?: string
  size?: 'sm' | 'md' | 'lg'
  radius?: number
  inset?: number
  equalSlots?: boolean
  stretch?: number
  squash?: number
  speed?: number
  glide?: number
  draggable?: boolean
  disabled?: boolean
  itemRole?: 'radio' | 'tab' | 'button'
  className?: string
  'aria-label'?: string
}

interface SegmentSlot {
  l: number
  r: number
}

interface DragState {
  id: number
  x0: number
  slot: number
  onThumb: boolean
  live: boolean
  offset: number
  width: number
  history: [number, number][]
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const SPRING_UI = { type: 'spring' as const, duration: 0.3, bounce: 0 }
const SPRING_MOMENTUM = { type: 'spring' as const, duration: 0.4, bounce: 0.2 }
const SPRING_RELAX = { type: 'spring' as const, duration: 0.16, bounce: 0 }
const DILATE = 0.19
const HANDOFF = 0.15
const FLICK = 110
const MAX_VELOCITY = 2000
const DEADZONE = 4
const SLOP = 10
const RUBBER = 0.55
const SIZES = {
  sm: { height: 28, font: 12, pad: 10, min: 36 },
  md: { height: 36, font: 13, pad: 14, min: 44 },
  lg: { height: 44, font: 14, pad: 18, min: 48 },
} as const

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const rubber = (over: number, dimension: number) =>
  (over * dimension * RUBBER) / (dimension + RUBBER * Math.abs(over))
const project = (velocity: number, glide: number) => {
  const decay = 1 - 0.1 * Math.pow(0.05, glide / 100)
  return ((velocity / 1000) * decay) / (1 - decay)
}
const velocityOf = (history: [number, number][], now: number) => {
  const recent = history.filter(([time]) => now - time <= 100)
  if (recent.length < 2) return 0
  const [startTime, startX] = recent[0]
  const [endTime, endX] = recent[recent.length - 1]
  return endTime - startTime >= 8 ? ((endX - startX) / (endTime - startTime)) * 1000 : 0
}
const nearestSlot = (slots: SegmentSlot[], x: number) => {
  let best = 0
  for (let i = 1; i < slots.length; i += 1) {
    const center = (slots[i].l + slots[i].r) / 2
    const bestCenter = (slots[best].l + slots[best].r) / 2
    if (Math.abs(center - x) < Math.abs(bestCenter - x)) best = i
  }
  return best
}

export default function RubberSegment({
  items,
  value,
  defaultValue,
  onChange,
  trackColor = '#F1EEE6',
  thumbColor = '#191919',
  textColor = '#68645F',
  activeTextColor = '#F8F6F0',
  size = 'md',
  radius = 4,
  inset = 3,
  equalSlots = true,
  stretch = 100,
  squash = 3,
  speed = 1,
  glide = 75,
  draggable = true,
  disabled = false,
  itemRole = 'radio',
  className = '',
  'aria-label': ariaLabel = 'Segmented control',
}: RubberSegmentProps) {
  const list: RubberSegmentItem[] = items.map((item) =>
    typeof item === 'string' ? { value: item, label: item } : item,
  )
  const [inner, setInner] = useState(defaultValue ?? list[0]?.value)
  const current = value !== undefined ? value : inner
  const foundIndex = list.findIndex((item) => item.value === current)
  const index = foundIndex >= 0 ? foundIndex : 0
  const reduceMotion = useReducedMotion()

  const trackRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const slots = useRef<SegmentSlot[]>([])
  const box = useRef<DOMRect | null>(null)
  const committed = useRef(index)
  const handoff = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const drag = useRef<DragState | null>(null)
  const generation = useRef(0)

  const edgeL = useMotionValue(0)
  const edgeR = useMotionValue(0)
  const innerW = useMotionValue(0)
  const thumbRadius = Math.max(0, radius - inset)
  const clipPath = useTransform(
    () =>
      `inset(0 ${Math.max(0, innerW.get() - edgeR.get())}px 0 ${Math.max(0, edgeL.get())}px round ${thumbRadius}px)`,
  )

  const duration = (seconds: number) => seconds / Math.max(speed, 0.01)

  const jumpTo = (target: number) => {
    const slot = slots.current[target]
    if (!slot) return
    clearTimeout(handoff.current)
    generation.current += 1
    edgeL.jump(slot.l)
    edgeR.jump(slot.r)
  }

  const measure = () => {
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    box.current = rect
    slots.current = list.map((_, i) => {
      const element = itemRefs.current[i]
      if (!element) return { l: 0, r: 0 }
      const itemRect = element.getBoundingClientRect()
      return {
        l: itemRect.left - rect.left - inset,
        r: itemRect.right - rect.left - inset,
      }
    })
    innerW.set(rect.width - inset * 2)
    jumpTo(committed.current)
  }

  const listKey = list.map((item) => item.value).join('|')
  useLayoutEffect(() => {
    measure()
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    if (typeof document !== 'undefined' && document.fonts) {
      void document.fonts.ready.then(measure)
    }
    return () => observer.disconnect()
    // Measurement depends on the labels' rendered widths as well as their values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, size, inset, equalSlots])

  useEffect(() => {
    if (!drag.current && committed.current !== index) {
      committed.current = index
      jumpTo(index)
    }
  })

  useEffect(
    () => () => {
      clearTimeout(handoff.current)
      edgeL.stop()
      edgeR.stop()
    },
    [edgeL, edgeR],
  )

  const commit = (target: number) => {
    const item = list[target]
    if (!item || target === committed.current) return
    committed.current = target
    if (value === undefined) setInner(item.value)
    onChange?.(item.value, target)
  }

  const land = (target: number, velocity: number | null, flick: boolean, withSquash: boolean) => {
    const slot = slots.current[target]
    if (!slot) return
    const currentGeneration = ++generation.current
    const direction = Math.sign((slot.l + slot.r) / 2 - (edgeL.get() + edgeR.get()) / 2) || 1
    const [leading, leadingTarget, trailing, trailingTarget] =
      direction > 0
        ? [edgeR, slot.r, edgeL, slot.l]
        : [edgeL, slot.l, edgeR, slot.r]
    const velocityFor = (motionValue: typeof edgeL) =>
      clamp(
        velocity === null ? motionValue.getVelocity() : velocity,
        -MAX_VELOCITY,
        MAX_VELOCITY,
      )

    animate(leading, leadingTarget, {
      ...(flick ? SPRING_MOMENTUM : SPRING_UI),
      duration: duration(flick ? 0.4 : 0.3),
      velocity: velocityFor(leading),
    })

    const trailingVelocity = velocityFor(trailing)
    if (!withSquash || squash <= 0) {
      animate(trailing, trailingTarget, {
        ...SPRING_UI,
        duration: duration(0.3),
        velocity: trailingVelocity,
      })
      return
    }

    void animate(trailing, trailingTarget + direction * squash, {
      ...SPRING_UI,
      duration: duration(0.3),
      velocity: trailingVelocity,
    }).then(() => {
      if (generation.current === currentGeneration) {
        animate(trailing, trailingTarget, {
          ...SPRING_RELAX,
          duration: duration(0.16),
        })
      }
    })
  }

  const travel = (from: number, to: number) => {
    const start = slots.current[from]
    const end = slots.current[to]
    if (!start || !end) return
    clearTimeout(handoff.current)
    generation.current += 1
    if (reduceMotion) {
      edgeL.jump(end.l)
      edgeR.jump(end.r)
      return
    }
    const amount = stretch / 100
    const tween = { duration: duration(DILATE), ease: EASE_OUT }
    animate(edgeL, end.l + (Math.min(start.l, end.l) - end.l) * amount, tween)
    animate(edgeR, end.r + (Math.max(start.r, end.r) - end.r) * amount, tween)
    handoff.current = setTimeout(
      () => land(to, null, false, true),
      duration(HANDOFF) * 1000,
    )
  }

  const localX = (event: { clientX: number }) =>
    event.clientX - (box.current ? box.current.left : 0) - inset

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>, slot: number) => {
    if (disabled || drag.current || event.button !== 0) return
    const track = trackRef.current
    if (!track) return
    box.current = track.getBoundingClientRect()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture may be unavailable in an embedded browser.
    }
    const x = localX(event)
    const onThumb = draggable && x >= edgeL.get() && x <= edgeR.get()
    drag.current = {
      id: event.pointerId,
      x0: x,
      slot,
      onThumb,
      live: false,
      offset: 0,
      width: 0,
      history: [[event.timeStamp, x]],
    }
    if (onThumb) {
      clearTimeout(handoff.current)
      generation.current += 1
      edgeL.stop()
      edgeR.stop()
    } else if (!reduceMotion) {
      event.currentTarget.dataset.pressed = ''
    }
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || event.pointerId !== state.id || !state.onThumb) return
    const x = localX(event)
    state.history.push([event.timeStamp, x])
    if (state.history.length > 8) state.history.shift()
    if (!state.live) {
      if (Math.abs(x - state.x0) < DEADZONE) return
      state.live = true
      state.offset = x - edgeL.get()
      state.width = edgeR.get() - edgeL.get()
      if (trackRef.current) trackRef.current.dataset.held = ''
    }
    const width = innerW.get()
    const left = x - state.offset
    const maxLeft = width - state.width
    if (reduceMotion) {
      const boundedLeft = clamp(left, 0, maxLeft)
      edgeL.set(boundedLeft)
      edgeR.set(boundedLeft + state.width)
    } else if (left < 0) {
      edgeL.set(0)
      edgeR.set(state.width - rubber(-left, state.width))
    } else if (left > maxLeft) {
      edgeR.set(width)
      edgeL.set(maxLeft + rubber(left - maxLeft, state.width))
    } else {
      edgeL.set(left)
      edgeR.set(left + state.width)
    }
  }

  const release = () => {
    const state = drag.current
    if (!state) return null
    drag.current = null
    if (trackRef.current) delete trackRef.current.dataset.held
    const element = itemRefs.current[state.slot]
    if (element) delete element.dataset.pressed
    return state
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || event.pointerId !== state.id) return
    release()
    const x = localX(event)
    if (!state.live) {
      if (Math.abs(x - state.x0) <= SLOP && state.slot !== committed.current) {
        const from = committed.current
        commit(state.slot)
        travel(from, state.slot)
      }
      return
    }
    const velocity = velocityOf(state.history, event.timeStamp)
    const flick = Math.abs(velocity) > FLICK
    let target = nearestSlot(
      slots.current,
      (edgeL.get() + edgeR.get()) / 2 + project(velocity, glide),
    )
    if (flick && target === committed.current) {
      target = clamp(target + Math.sign(velocity), 0, list.length - 1)
    }
    commit(target)
    if (reduceMotion) jumpTo(target)
    else land(target, velocity, flick, flick)
  }

  const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || event.pointerId !== state.id) return
    release()
    if (!state.live) return
    if (reduceMotion) jumpTo(committed.current)
    else land(committed.current, null, false, false)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    const last = list.length - 1
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = Math.min(last, index + 1)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = Math.max(0, index - 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    if (next === index) return
    commit(next)
    jumpTo(next)
    itemRefs.current[next]?.focus()
  }

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>, slot: number) => {
    // Pointer input is handled by the drag lifecycle; detail === 0 covers keyboard activation.
    if (event.detail !== 0 || disabled || slot === committed.current) return
    const from = committed.current
    commit(slot)
    travel(from, slot)
  }

  const preset = SIZES[size]
  const groupRole = itemRole === 'tab' ? 'tablist' : itemRole === 'button' ? 'group' : 'radiogroup'

  return (
    <div
      ref={trackRef}
      role={groupRole}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      data-equal={equalSlots ? '' : undefined}
      data-draggable={draggable && !disabled ? '' : undefined}
      className={`rubber-segment${className ? ` ${className}` : ''}`}
      style={{
        '--rs-track': trackColor,
        '--rs-thumb': thumbColor,
        '--rs-ink': textColor,
        '--rs-ink-active': activeTextColor,
        '--rs-radius': `${radius}px`,
        '--rs-inset': `${inset}px`,
        '--rs-thumb-radius': `${thumbRadius}px`,
        '--rs-h': `${preset.height}px`,
        '--rs-font': `${preset.font}px`,
        '--rs-pad': `${preset.pad}px`,
        '--rs-min': `${preset.min}px`,
      } as React.CSSProperties}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
    >
      {list.map((item, i) => (
        <button
          key={item.value}
          ref={(element) => {
            itemRefs.current[i] = element
          }}
          type="button"
          role={itemRole === 'button' ? undefined : itemRole}
          aria-checked={itemRole === 'radio' ? i === index : undefined}
          aria-selected={itemRole === 'tab' ? i === index : undefined}
          aria-pressed={itemRole === 'button' ? i === index : undefined}
          tabIndex={i === index ? 0 : -1}
          disabled={disabled}
          className="rubber-segment__item"
          onPointerDown={(event) => handlePointerDown(event, i)}
          onKeyDown={handleKeyDown}
          onClick={(event) => handleClick(event, i)}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
      <motion.div className="rubber-segment__thumb" aria-hidden="true" style={{ clipPath }}>
        {list.map((item) => (
          <span key={item.value} className="rubber-segment__item rubber-segment__copy">
            {item.icon}
            {item.label}
          </span>
        ))}
      </motion.div>
    </div>
  )
}
