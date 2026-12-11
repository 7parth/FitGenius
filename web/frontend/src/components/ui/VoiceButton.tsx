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
        className={cn('rounded-[4px] flex items-center justify-center opacity-40 cursor-not-allowed bg-[#F0EEE6] border border-[#E8E6DC] text-[#87867F]', btn, className)}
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
        className={cn('rounded-[4px] flex items-center justify-center bg-[#E8F2EC] border border-[#2D6A4F]/40 text-[#2D6A4F] hover:bg-[#FFDAD6] hover:text-[#93000A] hover:border-[#BA1A1A] transition-colors', btn, className)}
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
          ? 'bg-[#FFDAD6] text-[#93000A] border-[#BA1A1A] ring-2 ring-[#BA1A1A]/30'
          : 'bg-[#FDF8F7] border-[#C7C7C0] text-[#464742] hover:bg-[#E3DACC] hover:text-[#141413]',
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
