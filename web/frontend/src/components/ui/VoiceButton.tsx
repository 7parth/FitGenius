import { Mic, MicOff, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface VoiceButtonProps {
  isListening: boolean
  isSupported: boolean
  isSpeaking?: boolean
  onToggle: () => void
  onCancelSpeech?: () => void
  size?: 'sm' | 'md' | 'lg'
  className?: string
  'aria-label'?: string
}

const sizeMap = {
  sm: { btn: 'w-8 h-8', icon: 'w-3.5 h-3.5' },
  md: { btn: 'w-10 h-10', icon: 'w-4 h-4' },
  lg: { btn: 'w-12 h-12', icon: 'w-5 h-5' },
}

export function VoiceButton({
  isListening,
  isSupported,
  isSpeaking = false,
  onToggle,
  onCancelSpeech,
  size = 'md',
  className,
  'aria-label': ariaLabel,
}: VoiceButtonProps) {
  const { btn, icon } = sizeMap[size]

  if (!isSupported) {
    return (
      <button
        disabled
        className={cn('rounded-[4px] flex items-center justify-center opacity-40 cursor-not-allowed bg-[#F1EEE6] border border-[#DED9D0] text-[#68645F]', btn, className)}
        title="Voice not supported in this browser"
        aria-label="Voice input not available"
      >
        <MicOff className={icon} />
      </button>
    )
  }

  if (isSpeaking) {
    return (
      <button
        onClick={onCancelSpeech}
        className={cn('rounded-[4px] flex items-center justify-center bg-[#E7EFEA] border border-[#2F5D4A]/40 text-[#2F5D4A] hover:bg-[#F6E2DF] hover:text-[#7A231D] hover:border-[#A63A32] transition-colors', btn, className)}
        aria-label="Stop speaking"
        title="Stop speaking"
      >
        <Volume2 className={cn(icon, 'animate-pulse')} />
      </button>
    )
  }

  return (
    <button
      onClick={onToggle}
      className={cn(
        'rounded-[4px] flex items-center justify-center border transition-colors duration-150',
        isListening
          ? 'bg-[#F6E2DF] text-[#7A231D] border-[#A63A32] ring-2 ring-[#A63A32]/30'
          : 'bg-[#FBF9F4] border-[#DED9D0] text-[#68645F] hover:bg-[#F1EEE6] hover:text-[#171717]',
        btn,
        className,
      )}
      aria-label={ariaLabel ?? (isListening ? 'Stop listening' : 'Start voice input')}
      aria-pressed={isListening}
    >
      {isListening
        ? <MicOff className={icon} />
        : <Mic className={icon} />
      }
    </button>
  )
}
