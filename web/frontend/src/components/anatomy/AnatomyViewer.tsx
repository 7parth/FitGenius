import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react'
import { mountAtlas } from './scene'
import { describe, roleFor, type Muscle } from './muscles'
import type { BodyView } from './camera'

export default function AnatomyViewer({
  view,
  revision,
  exercise,
  choices,
  onExercise,
}: {
  view: BodyView
  revision: number
  exercise: string
  choices: string[]
  onExercise: (name: string) => void
}) {
  const surface = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof mountAtlas>>()
  const [parts, setParts] = useState<Muscle[]>([])
  const [picked, pick] = useState<Muscle>()
  const [hover, setHover] = useState<Muscle>()
  const [isolated, isolate] = useState(false)
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    fail(false)
    setParts([])
    pick(undefined)
    setHover(undefined)
    // A released WebGL context belongs to its canvas. Strict Mode and Retry
    // can mount the next renderer before the old context-loss event arrives.
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', 'Interactive 3D muscle atlas')
    canvas.tabIndex = 0
    canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight')
    canvas.className = 'block h-full w-full touch-none cursor-grab active:cursor-grabbing'
    surface.current!.appendChild(canvas)
    try {
      scene.current = mountAtlas(canvas, {
        ready: setParts,
        fail: () => fail(true),
        hover: setHover,
        pick: (m) => {
          pick(m)
          isolate(false)
        },
      })
    } catch {
      fail(true)
    }
    return () => {
      scene.current?.dispose()
      scene.current = undefined
      canvas.remove()
    }
  }, [attempt])
  useEffect(() => scene.current?.orient(view), [view, revision, attempt])
  useEffect(() => scene.current?.exercise(exercise), [exercise, attempt])
  useEffect(() => scene.current?.select(picked?.muscleId ?? '', isolated), [picked, isolated, attempt])
  const info = picked && describe(picked.key)
  const field = 'min-w-0 rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0] px-2 py-1 text-xs text-[#171717]'
  return (
    <div className="relative z-10 flex h-[340px] min-w-0 w-full flex-col">
      <div className="flex items-center gap-2">
        <select
          aria-label="Exercise targets"
          className={field + ' flex-1'}
          value={exercise}
          onChange={(e) => onExercise(e.target.value)}
        >
          <option value="">Resting</option>
          {choices.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select
          aria-label="Inspect a muscle"
          className={field + ' flex-1'}
          value={picked?.muscleId ?? ''}
          onChange={(e) => {
            pick(parts.find((p) => p.muscleId === e.target.value))
            isolate(true)
          }}
        >
          <option value="">Muscles</option>
          {parts.map((p) => (
            <option key={p.muscleId} value={p.muscleId}>
              {p.label} · {p.side}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="Rotate figure left"
          title="Rotate figure left"
          onClick={() => scene.current?.rotate(-Math.PI / 6)}
          className="p-1 text-[#68645F] hover:text-[#171717]"
        >
          <ChevronLeft size={17} />
        </button>
        <button
          type="button"
          aria-label="Rotate figure right"
          title="Rotate figure right"
          onClick={() => scene.current?.rotate(Math.PI / 6)}
          className="p-1 text-[#68645F] hover:text-[#171717]"
        >
          <ChevronRight size={17} />
        </button>
        <button
          type="button"
          aria-label="Reset camera"
          title="Reset camera"
          onClick={() => scene.current?.orient(view)}
          className="p-1 text-[#68645F] hover:text-[#171717]"
        >
          <RotateCcw size={15} />
        </button>
      </div>
      <div className="relative flex flex-1 min-h-0">
        <div className="relative min-w-0 flex-1">
          <div ref={surface} className="h-full w-full" />
          {hover && (
            <span className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[4px] bg-[#191919] px-2 py-1 text-xs text-[#F8F6F0]">
              {hover.label} · {hover.side}
            </span>
          )}
        </div>
        {picked && (
          <aside
            aria-label="Muscle information"
            className="my-auto max-h-full w-[43%] max-w-44 overflow-auto rounded-[6px] border border-[#DED9D0] bg-[#F8F6F0] p-3 text-xs text-[#68645F]"
          >
            <button
              className="float-right p-1 text-[#68645F] hover:text-[#171717]"
              aria-label="Close muscle information"
              onClick={() => pick(undefined)}
            >
              <X size={14} />
            </button>
            <strong className="text-[#171717]">{picked.label}</strong>
            <p className="mt-1 capitalize">
              {picked.group} · {picked.side} {picked.region} · {picked.layer}
            </p>
            {info && (
              <>
                <p className="mt-3">{info[1]}</p>
                <p className="mt-2">{info[2]}</p>
              </>
            )}
            <p className="mt-3 font-medium text-[#BE603D]">{roleFor(exercise, picked.key)}</p>
            <label className="mt-3 flex items-center gap-1 text-[#171717]">
              <input type="checkbox" className="accent-[#D97850]" checked={isolated} onChange={(e) => isolate(e.target.checked)} />
              Isolate muscle
            </label>
          </aside>
        )}
        {(failed || !parts.length) && (
          <div
            role="status"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#F1EEE6] rounded-[4px] border border-[#DED9D0] text-sm text-[#68645F]"
          >
            {failed ? (
              <>
                3D anatomy unavailable. Check WebGL and reload the atlas.
                <button onClick={() => retry(attempt + 1)} className="text-[#171717] underline decoration-[#D97850] font-semibold">
                  Retry
                </button>
              </>
            ) : (
              'Loading muscle atlas…'
            )}
          </div>
        )}
      </div>
      <div className="flex justify-between gap-2 text-[10px] font-mono text-[#68645F]">
        <span>
          Drag, swipe horizontally or use ← → to rotate
        </span>
        <a href="/anatomy/ATTRIBUTION.txt" target="_blank" rel="noreferrer" className="underline">
          Atlas credits
        </a>
      </div>
    </div>
  )
}
