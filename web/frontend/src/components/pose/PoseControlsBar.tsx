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
      className="flex flex-wrap items-center gap-1.5 rounded-[6px] border border-[#DED9D0] bg-[#F1EEE6] px-3 py-2.5"
    >
      <button
        type="button"
        onClick={onToggleCamera}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-[#191919] hover:bg-[#2A2927] px-3 py-2 text-[11.5px] font-medium text-[#F8F6F0] transition-colors duration-150"
      >
        <Camera className="h-3.5 w-3.5 text-[#D97850]" aria-hidden="true" />
        <span>{cameraActive ? 'Stop camera' : 'Start camera'}</span>
      </button>

      <button
        type="button"
        disabled={!cameraActive}
        onClick={onTogglePause}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#DED9D0] bg-[#F8F6F0] px-2.5 py-2 text-[11.5px] font-medium text-[#171717] hover:bg-[#EBE6DC] disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150"
      >
        {paused ? (
          <Play className="h-3.5 w-3.5 text-[#BE603D]" aria-hidden="true" />
        ) : (
          <Pause className="h-3.5 w-3.5 text-[#68645F]" aria-hidden="true" />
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
            ? 'border-[#2F5D4A]/35 bg-[#E7EFEA] text-[#2F5D4A]'
            : 'border-[#DED9D0] bg-[#F8F6F0] text-[#171717] hover:bg-[#EBE6DC]'
        }`}
      >
        {voiceActive ? (
          <Volume2 className="h-3.5 w-3.5 text-[#2F5D4A]" aria-hidden="true" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 text-[#68645F]" aria-hidden="true" />
        )}
        <span>Voice cues: {voiceActive ? 'On' : 'Off'}</span>
        {voiceActive && (
          <span className="h-1.5 w-1.5 rounded-full bg-[#2F5D4A]" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        disabled={!canCalibrate}
        onClick={onCalibrate}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#DED9D0] bg-[#F8F6F0] px-2.5 py-2 text-[11.5px] font-medium text-[#171717] hover:bg-[#EBE6DC] disabled:cursor-not-allowed disabled:opacity-40 transition-colors duration-150"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#68645F]" aria-hidden="true" />
        <span>Calibrate ROM</span>
      </button>

      <button
        type="button"
        onClick={onResetReps}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#DED9D0] bg-[#F8F6F0] px-2.5 py-2 text-[11.5px] font-medium text-[#171717] hover:bg-[#EBE6DC] transition-colors duration-150"
      >
        <RotateCcw className="h-3.5 w-3.5 text-[#68645F]" aria-hidden="true" />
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
              ? 'border-[#D97850]/50 bg-[#EBE6DC] text-[#BE603D]'
              : 'border-[#DED9D0] bg-[#F8F6F0] text-[#68645F] hover:text-[#171717]'
          }`}
        >
          <Bug className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Debug</span>
        </button>
      )}

      <button
        type="button"
        onClick={onEndSession}
        className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#A63A32]/30 bg-[#F6E2DF] px-3 py-2 text-[11.5px] font-medium text-[#7A231D] hover:bg-[#A63A32] hover:text-[#F8F6F0] transition-colors duration-150"
      >
        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
        <span>End session</span>
      </button>
    </div>
  )
}
