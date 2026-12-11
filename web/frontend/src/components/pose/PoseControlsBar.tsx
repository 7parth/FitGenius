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
      className="flex flex-wrap items-center gap-1.5 rounded-[6px] border border-[#E8E6DC] bg-[#F0EEE6] px-3 py-2.5"
    >
      <button
        type="button"
        onClick={onToggleCamera}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-[#141413] hover:bg-[#313030] px-3 py-2 text-[11.5px] font-medium text-[#FAF9F5] transition-colors duration-150"
      >
        <Camera className="h-3.5 w-3.5 text-[#D97757]" aria-hidden="true" />
        <span>{cameraActive ? 'Stop camera' : 'Start camera'}</span>
      </button>

      <button
        type="button"
        disabled={!cameraActive}
        onClick={onTogglePause}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#C7C7C0] bg-[#FDF8F7] px-2.5 py-2 text-[11.5px] font-medium text-[#141413] hover:bg-[#E3DACC] disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150"
      >
        {paused ? (
          <Play className="h-3.5 w-3.5 text-[#9E472A]" aria-hidden="true" />
        ) : (
          <Pause className="h-3.5 w-3.5 text-[#5E5F5C]" aria-hidden="true" />
        )}
        <span>{paused ? 'Resume tracking' : 'Pause tracking'}</span>
      </button>

      <button
        type="button"
        onClick={onToggleVoice}
        disabled={!voiceSupported}
        title={
          !voiceSupported
            ? 'Audio playback is not available in this browser'
            : 'Speak technique cues with Groq Orpheus'
        }
        aria-pressed={voiceActive}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border px-2.5 py-2 text-[11.5px] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
          voiceActive
            ? 'border-[#2D6A4F]/35 bg-[#E8F2EC] text-[#2D6A4F]'
            : 'border-[#C7C7C0] bg-[#FDF8F7] text-[#141413] hover:bg-[#E3DACC]'
        }`}
      >
        {voiceActive ? (
          <Volume2 className="h-3.5 w-3.5 text-[#2D6A4F]" aria-hidden="true" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 text-[#5E5F5C]" aria-hidden="true" />
        )}
        <span>Voice cues: {voiceActive ? 'On' : 'Off'}</span>
        {voiceActive && (
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        disabled={!canCalibrate}
        onClick={onCalibrate}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#C7C7C0] bg-[#FDF8F7] px-2.5 py-2 text-[11.5px] font-medium text-[#141413] hover:bg-[#E3DACC] disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#5E5F5C]" aria-hidden="true" />
        <span>Calibrate ROM</span>
      </button>

      <button
        type="button"
        onClick={onResetReps}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#C7C7C0] bg-[#FDF8F7] px-2.5 py-2 text-[11.5px] font-medium text-[#141413] hover:bg-[#E3DACC] transition-colors duration-150"
      >
        <RotateCcw className="h-3.5 w-3.5 text-[#5E5F5C]" aria-hidden="true" />
        <span>Reset reps</span>
      </button>

      {hasDebugInfo && (
        <button
          type="button"
          onClick={onToggleDebug}
          aria-pressed={showDebug}
          aria-label={`Debug: ${showDebug ? 'On' : 'Off'}`}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border px-2.5 py-2 text-[11.5px] font-medium transition-colors duration-150 ${
            showDebug
              ? 'border-[#D97757]/50 bg-[#E3DACC] text-[#9E472A]'
              : 'border-[#C7C7C0] bg-[#FDF8F7] text-[#5E5F5C] hover:text-[#141413]'
          }`}
        >
          <Bug className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Debug</span>
        </button>
      )}

      <button
        type="button"
        onClick={onEndSession}
        className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3 py-2 text-[11.5px] font-medium text-[#93000A] hover:bg-[#BA1A1A] hover:text-[#FFFFFF] transition-colors duration-150"
      >
        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
        <span>End session</span>
      </button>
    </div>
  )
}
