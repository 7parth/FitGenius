import {
  Bug,
  Camera,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react'

interface PoseControlsBarProps {
  cameraActive: boolean
  paused: boolean
  voiceActive: boolean
  voiceSupported: boolean
  canCalibrate: boolean
  hasDebugInfo: boolean
  showDebug: boolean
  onToggleCamera: () => void
  onTogglePause: () => void
  onToggleVoice: () => void
  onCalibrate: () => void
  onResetReps: () => void
  onToggleDebug: () => void
  onEndSession: () => void
}

export function PoseControlsBar({
  cameraActive,
  paused,
  voiceActive,
  voiceSupported,
  canCalibrate,
  hasDebugInfo,
  showDebug,
  onToggleCamera,
  onTogglePause,
  onToggleVoice,
  onCalibrate,
  onResetReps,
  onToggleDebug,
  onEndSession,
}: PoseControlsBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Camera and tracking controls"
      className="flex flex-wrap items-center gap-1.5 rounded-[16px] border border-white/[0.08] bg-[#1B1D22] px-3 py-2.5 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.65)]"
    >
      <button
        type="button"
        onClick={onToggleCamera}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[11px] bg-gradient-to-br from-[#A8DFF5] to-[#75BDF4] px-3 py-2 text-[11.5px] font-semibold text-[#0E131B] shadow-[0_6px_18px_rgba(131,207,255,0.22)] hover:brightness-105 active:scale-95 transition-all duration-150"
      >
        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{cameraActive ? 'Stop camera' : 'Start camera'}</span>
      </button>

      <button
        type="button"
        disabled={!cameraActive}
        onClick={onTogglePause}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[11px] border border-white/[0.08] bg-[#23252B] px-2.5 py-2 text-[11.5px] font-medium text-[#F5F5F7] hover:bg-[#2C2F37] disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150"
      >
        {paused ? (
          <Play className="h-3.5 w-3.5 text-[#83CFFF]" aria-hidden="true" />
        ) : (
          <Pause className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
        )}
        <span>{paused ? 'Resume tracking' : 'Pause tracking'}</span>
      </button>

      <button
        type="button"
        onClick={onToggleVoice}
        disabled={!voiceSupported}
        title={
          !voiceSupported
            ? 'Speech synthesis is not available in this browser'
            : 'Speak technique cues through your speakers'
        }
        aria-pressed={voiceActive}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[11px] border px-2.5 py-2 text-[11.5px] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
          voiceActive
            ? 'border-[#4ADE80]/35 bg-[#16271E] text-[#D1FAE5]'
            : 'border-white/[0.08] bg-[#23252B] text-[#F5F5F7] hover:bg-[#2C2F37]'
        }`}
      >
        {voiceActive ? (
          <Volume2 className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
        )}
        <span>Voice cues: {voiceActive ? 'On' : 'Off'}</span>
        {voiceActive && (
          <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        disabled={!canCalibrate}
        onClick={onCalibrate}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[11px] border border-white/[0.08] bg-[#23252B] px-2.5 py-2 text-[11.5px] font-medium text-[#F5F5F7] hover:bg-[#2C2F37] disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
        <span>Calibrate ROM</span>
      </button>

      <button
        type="button"
        onClick={onResetReps}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[11px] border border-white/[0.08] bg-[#23252B] px-2.5 py-2 text-[11.5px] font-medium text-[#F5F5F7] hover:bg-[#2C2F37] transition-colors duration-150"
      >
        <RotateCcw className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
        <span>Reset reps</span>
      </button>

      {hasDebugInfo && (
        <button
          type="button"
          onClick={onToggleDebug}
          aria-pressed={showDebug}
          aria-label={`Debug: ${showDebug ? 'On' : 'Off'}`}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[11px] border px-2.5 py-2 text-[11.5px] font-medium transition-colors duration-150 ${
            showDebug
              ? 'border-[#67DDF5]/40 bg-[#14252C] text-[#67DDF5]'
              : 'border-white/[0.08] bg-[#23252B] text-[#A1A1AA] hover:text-white'
          }`}
        >
          <Bug className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Debug</span>
        </button>
      )}

      <button
        type="button"
        onClick={onEndSession}
        className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-[11px] border border-[#F87171]/25 bg-[#462124] px-3 py-2 text-[11.5px] font-semibold text-[#FECACA] hover:bg-[#58282C] active:scale-95 transition-all duration-150"
      >
        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
        <span>End session</span>
      </button>
    </div>
  )
}
