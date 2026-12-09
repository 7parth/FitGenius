import type { RefObject } from 'react'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HelpCircle,
  Layers,
} from 'lucide-react'
import type { FormStatus, PoseModelKey, RepResult } from '@/lib/pose'

export interface PoseCatalogEntry {
  key: PoseModelKey
  name: string
  equipment: string[]
  fromApi: boolean
}

interface PoseCameraStageProps {
  videoRef: RefObject<HTMLVideoElement>
  canvasRef: RefObject<HTMLCanvasElement>
  cameraActive: boolean
  cameraError: string
  paused: boolean
  tracking: boolean
  effectiveStatus: FormStatus
  effectiveDetail: string
  lastRepResult: RepResult | null
  reps: number
  setNumber: number
  score: number
  jointAngle: number | null
  side: 'left' | 'right' | null
  catalog: PoseCatalogEntry[]
  currentEntry: PoseCatalogEntry
  cameraAngleText: string
  equipmentLabel: string
  exercisesLoading: boolean
  exercisesError: boolean
  checkMyForm: boolean
  savePending: boolean
  saved: boolean
  sessionEnded: boolean
  saveWarning: string
  saveError: string | null
  restSeconds: number
  onRetryCatalog: () => void
  onSelectExercise: (key: PoseModelKey) => void
  onStartCamera: () => void
  onToggleCheckMyForm: (checked: boolean) => void
  onSaveSet: () => void
  onDismissWarning: () => void
  onRetrySave: () => void
  onBeginNextSet: () => void
  onAddRestSeconds: () => void
  reviewSlot?: React.ReactNode
}

function StatusBadge({
  status,
  detail,
}: {
  status: FormStatus
  detail: string
}) {
  if (status === 'GOOD') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-start gap-2 rounded-xl border border-[#4ADE80]/40 bg-[#10261B]/85 px-3 py-2 text-[#D1FAE5] backdrop-blur-md shadow-lg"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" />
        <div className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#4ADE80]">
            GOOD
          </span>
          <p className="text-xs text-[#ECFDF5] leading-snug">{detail}</p>
        </div>
      </div>
    )
  }

  if (status === 'FIX') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-start gap-2 rounded-xl border border-[#FBBF24]/50 bg-[#291E0B]/85 px-3 py-2 text-[#FEF3C7] backdrop-blur-md shadow-lg"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
        <div className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
            FIX
          </span>
          <p className="text-xs text-[#FFFBEB] leading-snug">{detail}</p>
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2 rounded-xl border border-white/[0.12] bg-[#161820]/85 px-3 py-2 text-[#A1A1AA] backdrop-blur-md shadow-lg"
    >
      <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
      <div className="min-w-0">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#F5F5F7]">
          CAN&apos;T CHECK
        </span>
        <p className="text-xs text-[#A1A1AA] leading-snug">{detail}</p>
      </div>
    </div>
  )
}

function RepStatusIcon({ status }: { status: FormStatus }) {
  if (status === 'GOOD') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" />
  }
  if (status === 'FIX') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
  }
  return <HelpCircle className="h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
}

export function PoseCameraStage({
  videoRef,
  canvasRef,
  cameraActive,
  cameraError,
  paused,
  tracking,
  effectiveStatus,
  effectiveDetail,
  lastRepResult,
  reps,
  setNumber,
  score,
  jointAngle,
  side,
  catalog,
  currentEntry,
  cameraAngleText,
  equipmentLabel,
  exercisesLoading,
  exercisesError,
  checkMyForm,
  savePending,
  saved,
  sessionEnded,
  saveWarning,
  saveError,
  restSeconds,
  onRetryCatalog,
  onSelectExercise,
  onStartCamera,
  onToggleCheckMyForm,
  onSaveSet,
  onDismissWarning,
  onRetrySave,
  onBeginNextSet,
  onAddRestSeconds,
  reviewSlot,
}: PoseCameraStageProps) {
  const safeScore = Math.min(100, Math.max(0, Math.round(score)))
  const ringCircumference = 2 * Math.PI * 16
  const ringOffset = ringCircumference * (1 - (reps > 0 ? Math.max(0.08, safeScore / 100) : 0))

  return (
    <div className="rounded-[20px] bg-[#1B1D22] border border-white/[0.08] p-4 shadow-[0_18px_42px_-18px_rgba(0,0,0,0.72)]">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px] gap-4 items-stretch">
        {/* Main Live Camera Viewport (width locked strictly to 1fr track; inner 16:9 stage preserves exact MediaPipe alignment) */}
        <div className="relative min-w-0 w-full min-h-[340px] sm:min-h-[380px] h-full overflow-hidden rounded-[18px] bg-[#101113] border border-white/[0.08] flex items-center justify-center">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative w-full aspect-video">
              <video
                ref={videoRef}
                muted
                playsInline
                className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
              />
              <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
            </div>
          </div>

          {/* Corner Framing Brackets */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-3.5">
            <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-md border-t-2 border-l-2 border-[#67DDF5]/75" />
            <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-md border-t-2 border-r-2 border-[#67DDF5]/75" />
            <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-md border-b-2 border-l-2 border-[#67DDF5]/75" />
            <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-md border-b-2 border-r-2 border-[#67DDF5]/75" />
          </div>

          {/* Camera-Off Framing State */}
          {!cameraActive && (
            <div className="relative z-10 flex w-full flex-col justify-between gap-4 bg-[#101113]/90 p-4 sm:p-5 text-center min-h-[340px] sm:min-h-[380px]">
              <div className="self-start text-left max-w-[280px]">
                <StatusBadge status={effectiveStatus} detail={effectiveDetail} />
              </div>

              <div className="flex flex-col items-center justify-center my-auto py-2">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#83CFFF]/15 border border-[#83CFFF]/25 text-[#83CFFF] flex items-center justify-center mb-2.5">
                  <Camera className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                </div>
                <p className="font-display text-lg sm:text-xl font-semibold text-[#F5F5F7]">
                  Ready to track your form?
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#83CFFF]">
                  Camera setup before starting
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#4ADE80]">
                  {cameraAngleText}
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#A1A1AA]">
                  Keep your full body framed with steady lighting for accurate rep detection.
                </p>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="mt-4 inline-flex items-center gap-2 rounded-[12px] bg-gradient-to-br from-[#A8DFF5] to-[#75BDF4] px-5 py-2.5 text-sm font-semibold text-[#0E131B] shadow-[0_8px_22px_rgba(131,207,255,0.25)] hover:brightness-105 active:scale-95 transition-all duration-150"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Start camera</span>
                </button>
              </div>
            </div>
          )}

          {/* Top-Left Status Overlay during active tracking */}
          {cameraActive && (
            <div className="absolute left-3.5 top-3.5 z-10 max-w-[270px] space-y-2">
              <StatusBadge status={effectiveStatus} detail={effectiveDetail} />
            </div>
          )}

          {/* Top-Right Live Indicator & Last Rep Grade */}
          <div className="absolute right-3.5 top-3.5 z-10 flex flex-col items-end gap-2">
            {cameraActive && (
              <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#161820]/85 px-3 py-1.5 text-xs font-medium text-[#F5F5F7] backdrop-blur-md">
                <span
                  className={`h-2 w-2 rounded-full ${
                    paused
                      ? 'bg-[#FBBF24]'
                      : tracking
                      ? 'bg-[#4ADE80] animate-pulse shadow-[0_0_8px_rgba(74,222,128,0.85)]'
                      : 'bg-[#83CFFF]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {paused
                    ? 'Tracking Paused'
                    : tracking
                    ? 'Camera Active'
                    : 'Waiting for Pose'}
                </span>
              </div>
            )}

            {lastRepResult && (
              <div
                aria-live="polite"
                className="flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#161820]/90 px-3 py-2 text-xs shadow-lg backdrop-blur-md"
              >
                <RepStatusIcon status={lastRepResult.status} />
                <div>
                  <span className="font-semibold text-[#F5F5F7]">
                    Rep #{lastRepResult.repNumber}:{' '}
                    {lastRepResult.status === 'CANT_CHECK'
                      ? "CAN'T CHECK"
                      : lastRepResult.status}
                  </span>
                  <span className="block text-[11px] text-[#A1A1AA]">
                    {lastRepResult.cue?.text ??
                      lastRepResult.cantCheckReason ??
                      `${lastRepResult.minAngle}°–${lastRepResult.maxAngle}° · ${lastRepResult.score}%`}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Floating Live HUD Overlay (Only visible when camera is active) */}
          {cameraActive && (
            <div
              aria-atomic="true"
              role="status"
              className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-[#14161D]/85 px-4 py-2.5 backdrop-blur-md"
            >
              {/* Left: Circular Rep Counter & Set */}
              <div className="flex items-center gap-3">
                <div className="relative h-10 w-10 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90" aria-hidden="true">
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="#83CFFF"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-200"
                    />
                  </svg>
                  <Layers className="absolute h-4 w-4 text-[#83CFFF]" aria-hidden="true" />
                </div>

                <div>
                  <p className="text-[11px] font-medium text-[#A1A1AA] uppercase tracking-wider">
                    Set {setNumber} {side ? `· ${side} side` : ''}
                  </p>
                  <p className="font-display text-xl font-bold leading-none text-[#F5F5F7] tabular-nums">
                    {reps}{' '}
                    <span className="text-xs font-medium text-[#A1A1AA]">
                      {reps === 1 ? 'rep' : 'reps'}
                    </span>
                  </p>
                </div>
              </div>

              {/* Right: Tracked Angle + Form Score Bar */}
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="block text-[11px] text-[#A1A1AA]">Joint angle</span>
                  <span className="font-display text-sm font-semibold text-[#F5F5F7] tabular-nums">
                    {jointAngle !== null ? `${jointAngle}°` : '—'}
                  </span>
                </div>

                <div className="min-w-[116px] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Form Score</span>
                    <span className="font-semibold text-[#F5F5F7] tabular-nums">
                      {safeScore}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#4ADE80] to-[#83CFFF] transition-all duration-200"
                      style={{ width: `${safeScore}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {cameraError && (
            <div
              role="alert"
              className="absolute bottom-3.5 left-3.5 right-3.5 z-20 rounded-xl border border-[#F87171]/40 bg-[#3B1719]/95 px-3.5 py-2.5 text-xs text-[#FECACA] backdrop-blur-md"
            >
              {cameraError}
            </div>
          )}
        </div>

        {/* Right Edge Inside Studio Card: Exercise Selector, Required Angle & Session Set */}
        <div className="flex flex-col justify-between gap-3">
          {/* Exercise Selector */}
          <div className="rounded-[14px] bg-[#23252B] border border-white/[0.08] p-3.5 space-y-2">
            <label
              htmlFor="pose-exercise-select"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Exercise
            </label>
            <select
              id="pose-exercise-select"
              aria-label="Select exercise"
              value={currentEntry.key}
              onChange={(event) => onSelectExercise(event.target.value as PoseModelKey)}
              disabled={exercisesLoading}
              className="w-full rounded-[10px] border border-white/[0.1] bg-[#151619] px-3 py-2 text-sm font-medium text-[#F5F5F7] focus:border-[#83CFFF] focus:outline-none"
            >
              {exercisesLoading ? (
                <option>Loading exercises…</option>
              ) : (
                catalog.map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.name}
                    {entry.equipment.length
                      ? ` (${entry.equipment.join(', ').replace(/_/g, ' ')})`
                      : ''}
                  </option>
                ))
              )}
            </select>

            {exercisesError && (
              <p role="alert" className="flex items-center justify-between gap-2 text-xs text-[#FECACA]">
                <span>Could not load catalog — using defaults.</span>
                <button
                  type="button"
                  onClick={onRetryCatalog}
                  className="rounded-md bg-white/[0.1] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/[0.2]"
                >
                  Retry
                </button>
              </p>
            )}
          </div>

          {/* Required Camera Angle Callout */}
          <div
            role="status"
            className="rounded-[14px] border border-[#4ADE80]/25 bg-[#122019] px-3.5 py-3 flex items-start gap-2.5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            <div className="min-w-0 text-xs">
              <span className="block font-medium text-[#D1FAE5]">Required camera angle:</span>
              <span className="mt-0.5 block text-[#A7F3D0] font-semibold leading-snug">
                {cameraAngleText}
              </span>
            </div>
          </div>

          {/* Session Set Controls */}
          <section
            aria-label="Session set"
            className="flex-1 flex flex-col justify-between rounded-[14px] bg-[#23252B] border border-white/[0.08] p-3.5 space-y-3"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F5F5F7]">Session set</h2>
                  <p className="text-[11px] text-[#71717A] capitalize">{equipmentLabel}</p>
                </div>
                <span className="rounded-md bg-[#83CFFF]/15 px-2.5 py-1 text-xs font-semibold text-[#83CFFF]">
                  Set {setNumber}
                </span>
              </div>

              <div className="space-y-1.5 text-xs pt-1 border-t border-white/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA]">Reps recorded</span>
                  <span className="font-semibold text-[#F5F5F7] tabular-nums">{reps}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA]">Form score</span>
                  <span className="font-semibold text-[#F5F5F7] tabular-nums">{safeScore}%</span>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2 pt-1 text-xs text-[#A1A1AA]">
                <input
                  type="checkbox"
                  checked={checkMyForm}
                  onChange={(e) => onToggleCheckMyForm(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#83CFFF]"
                />
                <span>Check My Form (sends frames to AI)</span>
              </label>

              {checkMyForm && (
                <p className="rounded-lg border border-[#83CFFF]/25 bg-[#83CFFF]/10 p-2 text-[11px] text-[#D1E9FF] leading-relaxed">
                  Enabled: up to 3 JPEG frames from one rep will be sent to{' '}
                  <strong>qwen/qwen3.8-27b via Groq</strong>. Frames are not stored.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={savePending || saved || sessionEnded}
                onClick={onSaveSet}
                className="w-full rounded-[12px] bg-gradient-to-br from-[#FFD1AC] to-[#F5A28F] px-4 py-2.5 text-sm font-bold text-[#1A130F] shadow-[0_8px_20px_rgba(245,162,143,0.18)] hover:brightness-105 active:scale-[0.99] transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {savePending
                  ? 'Saving…'
                  : saved
                  ? `Set ${setNumber - 1} saved`
                  : sessionEnded
                  ? 'Session ended'
                  : `Save Set ${setNumber}`}
              </button>

              {saveWarning && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-2 rounded-lg border border-[#FBBF24]/30 bg-[#32260F] p-2.5 text-xs text-[#FEF3C7]"
                >
                  <span className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                    <span>{saveWarning}</span>
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss warning"
                    onClick={onDismissWarning}
                    className="shrink-0 font-bold text-[#A1A1AA] hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}

              {saveError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#F87171]/35 bg-[#3B181A] p-2.5 text-xs text-[#FECACA]"
                >
                  <p>Could not save the set: {saveError}.</p>
                  <button
                    type="button"
                    onClick={onRetrySave}
                    className="mt-1.5 rounded-md bg-white/15 px-2.5 py-1 font-semibold text-white"
                  >
                    Retry save
                  </button>
                </div>
              )}

              {saved && (
                <div className="space-y-2 pt-1">
                  <p
                    aria-live="polite"
                    className="flex items-center gap-1.5 text-xs text-[#4ADE80]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Set saved to pose history.</span>
                  </p>
                  {reviewSlot}
                  <button
                    type="button"
                    onClick={onBeginNextSet}
                    className="w-full rounded-[10px] border border-white/[0.1] bg-[#151619] px-3 py-2 text-xs font-semibold text-[#F5F5F7] hover:bg-white/[0.06] transition-colors"
                  >
                    Begin Set {setNumber}
                  </button>
                </div>
              )}

              {restSeconds > 0 && (
                <p aria-live="polite" className="text-center text-xs font-medium text-[#83CFFF] tabular-nums">
                  Rest: {String(Math.floor(restSeconds / 60)).padStart(2, '0')}:
                  {String(restSeconds % 60).padStart(2, '0')}{' '}
                  <button
                    type="button"
                    onClick={onAddRestSeconds}
                    className="ml-1.5 underline hover:text-white"
                  >
                    +15s
                  </button>
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
