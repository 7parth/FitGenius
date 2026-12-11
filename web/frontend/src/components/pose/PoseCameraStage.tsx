import type { RefObject } from 'react'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HelpCircle,
  Layers,
} from 'lucide-react'
import type { FormStatus, PoseModelKey, RepResult } from '@/lib/pose'
import TopographyPattern from '@/components/brand/TopographyPattern'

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
        className="flex items-start gap-2 rounded-[4px] border border-[#2F5D4A]/40 bg-[#E7EFEA]/95 px-3 py-2 text-[#2F5D4A] shadow-sm"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F5D4A]" aria-hidden="true" />
        <div className="min-w-0">
          <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2F5D4A]">
            GOOD
          </span>
          <p className="text-xs text-[#171717] leading-snug">{detail}</p>
        </div>
      </div>
    )
  }

  if (status === 'FIX') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-start gap-2 rounded-[4px] border border-[#B7792B]/50 bg-[#F7ECD9]/95 px-3 py-2 text-[#7A4F17] shadow-sm"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#7A4F17]" aria-hidden="true" />
        <div className="min-w-0">
          <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7A4F17]">
            FIX
          </span>
          <p className="text-xs text-[#171717] leading-snug">{detail}</p>
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2 rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0]/95 px-3 py-2 text-[#68645F] shadow-sm"
    >
      <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#68645F]" aria-hidden="true" />
      <div className="min-w-0">
        <span className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#171717]">
          CAN&apos;T CHECK
        </span>
        <p className="text-xs text-[#68645F] leading-snug">{detail}</p>
      </div>
    </div>
  )
}

function RepStatusIcon({ status }: { status: FormStatus }) {
  if (status === 'GOOD') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2F5D4A]" aria-hidden="true" />
  }
  if (status === 'FIX') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-[#7A4F17]" aria-hidden="true" />
  }
  return <HelpCircle className="h-4 w-4 shrink-0 text-[#68645F]" aria-hidden="true" />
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
    <div className="rounded-[6px] bg-[#F1EEE6] border border-[#DED9D0] p-4">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px] gap-4 items-stretch">
        {/* Main Live Camera Viewport (width locked strictly to 1fr track; inner 16:9 stage preserves exact MediaPipe alignment) */}
        <div className="relative min-w-0 w-full min-h-[340px] sm:min-h-[380px] h-full overflow-hidden rounded-[6px] bg-[#191919] border border-[#191919] flex items-center justify-center">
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
            <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-[2px] border-t-2 border-l-2 border-[#D97850]/80" />
            <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-[2px] border-t-2 border-r-2 border-[#D97850]/80" />
            <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-[2px] border-b-2 border-l-2 border-[#D97850]/80" />
            <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-[2px] border-b-2 border-r-2 border-[#D97850]/80" />
          </div>

          {/* Camera-Off Framing State */}
          {!cameraActive && (
            <div className="relative z-10 flex w-full flex-col justify-between gap-4 bg-[#191919]/95 p-4 sm:p-5 text-center min-h-[340px] sm:min-h-[380px] overflow-hidden">
              <TopographyPattern tone="copper" opacity={0.11} />
              <div className="relative z-10 self-start text-left max-w-[280px]">
                <StatusBadge status={effectiveStatus} detail={effectiveDetail} />
              </div>

              <div className="relative z-10 flex flex-col items-center justify-center my-auto py-2">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-[6px] bg-[#F8F6F0]/10 border border-[#F8F6F0]/15 text-[#D97850] flex items-center justify-center mb-2.5">
                  <Camera className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                </div>
                <p className="font-display text-xl sm:text-2xl font-semibold text-[#F8F6F0]">
                  Ready to track your form?
                </p>
                <p className="mt-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#DED9D0]">
                  Camera setup before starting
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#D97850]">
                  {cameraAngleText}
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#DED9D0]/80">
                  Keep your full body framed with steady lighting for accurate rep detection.
                </p>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="mt-4 inline-flex items-center gap-2 rounded-[2px] bg-[#D97850] hover:bg-[#BE603D] px-5 py-2.5 text-sm font-medium text-[#F8F6F0] transition-colors duration-150"
                >
                  <Camera className="h-4 w-4 text-[#F8F6F0]" aria-hidden="true" />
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
              <div className="inline-flex items-center gap-2 rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0]/95 px-3 py-1.5 font-mono text-xs font-medium text-[#171717]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    paused
                      ? 'bg-[#B7792B]'
                      : tracking
                      ? 'bg-[#2F5D4A] animate-pulse'
                      : 'bg-[#2F4858]'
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
                className="flex items-center gap-2 rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0]/95 px-3 py-2 text-xs shadow-sm"
              >
                <RepStatusIcon status={lastRepResult.status} />
                <div>
                  <span className="font-semibold text-[#171717]">
                    Rep #{lastRepResult.repNumber}:{' '}
                    {lastRepResult.status === 'CANT_CHECK'
                      ? "CAN'T CHECK"
                      : lastRepResult.status}
                  </span>
                  <span className="block font-mono text-[11px] text-[#68645F]">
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
              className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0]/95 px-4 py-2.5 text-[#171717]"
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
                      stroke="#DED9D0"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="#D97850"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-200"
                    />
                  </svg>
                  <Layers className="absolute h-4 w-4 text-[#171717]" aria-hidden="true" />
                </div>

                <div>
                  <p className="font-mono text-[10px] font-medium text-[#68645F] uppercase tracking-wider">
                    Set {setNumber} {side ? `· ${side} side` : ''}
                  </p>
                  <p className="font-display text-xl font-semibold leading-none text-[#171717] tabular-nums">
                    {reps}{' '}
                    <span className="font-sans text-xs font-normal text-[#68645F]">
                      {reps === 1 ? 'rep' : 'reps'}
                    </span>
                  </p>
                </div>
              </div>

              {/* Right: Tracked Angle + Form Score Bar */}
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#68645F]">Joint angle</span>
                  <span className="font-mono text-sm font-semibold text-[#171717] tabular-nums">
                    {jointAngle !== null ? `${jointAngle}°` : '—'}
                  </span>
                </div>

                <div className="min-w-[116px] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#68645F]">Form Score</span>
                    <span className="font-mono font-semibold text-[#171717] tabular-nums">
                      {safeScore}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-[2px] bg-[#DED9D0] overflow-hidden">
                    <div
                      className="h-full rounded-[2px] bg-[#2F5D4A] transition-all duration-200"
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
              className="absolute bottom-3.5 left-3.5 right-3.5 z-20 rounded-[4px] border border-[#A63A32]/40 bg-[#F6E2DF] px-3.5 py-2.5 text-xs text-[#7A231D]"
            >
              {cameraError}
            </div>
          )}
        </div>

        {/* Right Edge Inside Studio Card: Exercise Selector, Required Angle & Session Set */}
        <div className="flex flex-col justify-between gap-3">
          {/* Exercise Selector */}
          <div className="rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] p-3.5 space-y-2">
            <label
              htmlFor="pose-exercise-select"
              className="block font-mono text-[11px] uppercase tracking-wider font-medium text-[#68645F]"
            >
              Exercise
            </label>
            <select
              id="pose-exercise-select"
              aria-label="Select exercise"
              value={currentEntry.key}
              onChange={(event) => onSelectExercise(event.target.value as PoseModelKey)}
              disabled={exercisesLoading}
              className="w-full rounded-[4px] border border-[#DED9D0] bg-[#F8F6F0] px-3 py-2 text-sm font-medium text-[#171717] focus:border-[#D97850] focus:outline-none"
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
              <p role="alert" className="flex items-center justify-between gap-2 text-xs text-[#A63A32]">
                <span>Could not load catalog — using defaults.</span>
                <button
                  type="button"
                  onClick={onRetryCatalog}
                  className="rounded-[2px] bg-[#F6E2DF] px-2 py-0.5 text-[11px] font-medium text-[#7A231D] hover:bg-[#A63A32] hover:text-[#F8F6F0]"
                >
                  Retry
                </button>
              </p>
            )}
          </div>

          {/* Required Camera Angle Callout */}
          <div
            role="status"
            className="rounded-[6px] border border-[#2F5D4A]/25 bg-[#E7EFEA] px-3.5 py-3 flex items-start gap-2.5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F5D4A]" aria-hidden="true" />
            <div className="min-w-0 text-xs">
              <span className="block font-medium text-[#2F5D4A]">Required camera angle:</span>
              <span className="mt-0.5 block text-[#171717] font-semibold leading-snug">
                {cameraAngleText}
              </span>
            </div>
          </div>

          {/* Session Set Controls */}
          <section
            aria-label="Session set"
            className="flex-1 flex flex-col justify-between rounded-[6px] bg-[#F8F6F0] border border-[#DED9D0] p-3.5 space-y-3"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#171717]">Session set</h2>
                  <p className="font-mono text-[11px] text-[#68645F] capitalize">{equipmentLabel}</p>
                </div>
                <span className="rounded-[4px] bg-[#EBE6DC] px-2.5 py-1 font-mono text-xs font-medium text-[#171717]">
                  Set {setNumber}
                </span>
              </div>

              <div className="space-y-1.5 text-xs pt-1.5 border-t border-[#DED9D0]">
                <div className="flex items-center justify-between">
                  <span className="text-[#68645F]">Reps recorded</span>
                  <span className="font-mono font-semibold text-[#171717] tabular-nums">{reps}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#68645F]">Form score</span>
                  <span className="font-mono font-semibold text-[#171717] tabular-nums">{safeScore}%</span>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2 pt-1 text-xs text-[#68645F]">
                <input
                  type="checkbox"
                  checked={checkMyForm}
                  onChange={(e) => onToggleCheckMyForm(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#D97850]"
                />
                <span>Check My Form (sends frames to AI)</span>
              </label>

              {checkMyForm && (
                <p className="rounded-[4px] border border-[#DED9D0] bg-[#EBE6DC] p-2 text-[11px] text-[#171717] leading-relaxed">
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
                className="w-full rounded-[2px] bg-[#191919] hover:bg-[#D97850] px-4 py-2.5 text-sm font-medium text-[#F8F6F0] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45"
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
                  className="flex items-start justify-between gap-2 rounded-[4px] border border-[#B7792B]/40 bg-[#F7ECD9] p-2.5 text-xs text-[#7A4F17]"
                >
                  <span className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7A4F17]" aria-hidden="true" />
                    <span>{saveWarning}</span>
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss warning"
                    onClick={onDismissWarning}
                    className="shrink-0 font-bold text-[#7A4F17] hover:text-[#171717]"
                  >
                    ✕
                  </button>
                </div>
              )}

              {saveError && (
                <div
                  role="alert"
                  className="rounded-[4px] border border-[#A63A32]/35 bg-[#F6E2DF] p-2.5 text-xs text-[#7A231D]"
                >
                  <p>Could not save the set: {saveError}.</p>
                  <button
                    type="button"
                    onClick={onRetrySave}
                    className="mt-1.5 rounded-[2px] bg-[#A63A32] px-2.5 py-1 font-medium text-[#F8F6F0]"
                  >
                    Retry save
                  </button>
                </div>
              )}

              {saved && (
                <div className="space-y-2 pt-1">
                  <p
                    aria-live="polite"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#2F5D4A]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Set saved to pose history.</span>
                  </p>
                  {reviewSlot}
                  <button
                    type="button"
                    onClick={onBeginNextSet}
                    className="w-full rounded-[2px] border border-[#DED9D0] bg-[#F8F6F0] px-3 py-2 text-xs font-medium text-[#171717] hover:bg-[#EBE6DC] transition-colors"
                  >
                    Begin Set {setNumber}
                  </button>
                </div>
              )}

              {restSeconds > 0 && (
                <p aria-live="polite" className="text-center font-mono text-xs font-medium text-[#BE603D] tabular-nums">
                  Rest: {String(Math.floor(restSeconds / 60)).padStart(2, '0')}:
                  {String(restSeconds % 60).padStart(2, '0')}{' '}
                  <button
                    type="button"
                    onClick={onAddRestSeconds}
                    className="ml-1.5 underline hover:text-[#171717]"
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
