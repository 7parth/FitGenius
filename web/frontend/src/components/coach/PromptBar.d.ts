import type { ComponentType } from 'react'
import type { VoicePillProps, VoicePillReactive, VoicePillStopReason } from '../ui/VoicePill'

interface PromptBarSource {
  key: string
  name: string
  description?: string
  icon?: unknown
  attach?: boolean
}

interface PromptBarCommand {
  key: string
  name: string
  description?: string
}

interface PromptBarModel {
  key: string
  name: string
  tag?: string
}

interface PromptBarProps {
  placeholder?: string
  sources?: PromptBarSource[]
  commands?: PromptBarCommand[]
  models?: PromptBarModel[]
  defaultModel?: string
  efforts?: string[]
  defaultEffort?: string
  onEffortChange?: (effort: string) => void
  busy?: boolean
  onSend?: (
    text: string,
    options: { attachments: string[]; model?: PromptBarModel; effort: string }
  ) => void | boolean | Promise<void | boolean>
  onStop?: () => void
  onAttach?: () => string | string[] | void | Promise<string | string[] | void>
  onDictate?: () => string | void | Promise<string | void>
  onDictateStart?: (detail: { source: VoicePillReactive }) => void | boolean | Promise<void | boolean>
  onDictateStop?: (detail: { reason: VoicePillStopReason; duration: number }) => void
  dictateProps?: Partial<Omit<VoicePillProps, 'onStart' | 'onStop'>>
  onValueChange?: (value: string) => void
  value?: string
  listening?: boolean
  maxLength?: number
  background?: string
  color?: string
  menuBackground?: string
  sparkColor?: string
  sparkBoost?: number
  width?: number
  radius?: number
  maxRows?: number
  morphDuration?: number
  squash?: number
  tilt?: number
  pressScale?: number
  className?: string
}

declare const PromptBar: ComponentType<PromptBarProps>
export default PromptBar
