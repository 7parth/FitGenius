import { useRef, useState } from 'react'
import { Attachment01Icon } from '@hugeicons/core-free-icons'
import { toast } from '@/components/ui/Toast'
import type { UseVoiceReturn } from '@/hooks/useVoice'
import PromptBar from './PromptBar.jsx'

interface Props {
  input: string
  setInput: (value: string) => void
  busy: boolean
  voice: UseVoiceReturn
  send: (content: string) => Promise<boolean>
}

const sources = [
  {
    key: 'files',
    name: 'Photos & files',
    description: 'Attach a TXT, CSV or JSON export',
    icon: Attachment01Icon,
    attach: true,
  },
]

const commands = [
  { key: 'workout', name: '/workout', description: 'Plan a workout' },
  { key: 'nutrition', name: '/nutrition', description: 'Get meal guidance' },
  { key: 'recovery', name: '/recovery', description: 'Review recovery' },
  { key: 'progress', name: '/progress', description: 'Review recent progress' },
]

const commandPrompts: Record<string, string> = {
  workout: 'Create a workout plan that fits my goals and recent training.',
  nutrition: 'Suggest a practical meal plan that supports my nutrition goals.',
  recovery: 'Review my recovery and suggest one useful adjustment for today.',
  progress: 'Review my recent progress and suggest one practical next step.',
}

export function CoachComposer({ input, setInput, busy, voice, send }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const attachResolver = useRef<((fileName?: string) => void) | null>(null)
  const fileContents = useRef(new Map<string, string>())
  const [reading, setReading] = useState(false)

  function selectFile() {
    return new Promise<string | undefined>((resolve) => {
      attachResolver.current = resolve
      fileRef.current?.click()
    })
  }

  async function readFile(file?: File) {
    const resolve = attachResolver.current
    attachResolver.current = null
    if (!file) {
      resolve?.(undefined)
      return
    }
    if (!/\.(txt|csv|json)$/i.test(file.name)) {
      toast.error('Choose a TXT, CSV or JSON export.')
      resolve?.(undefined)
      return
    }
    if (file.size > 50_000) {
      toast.error('Choose a file smaller than 50 KB.')
      resolve?.(undefined)
      return
    }

    setReading(true)
    try {
      const contents = await file.text()
      const existingLength = Array.from(fileContents.current.values()).reduce(
        (total, text) => total + text.length,
        0
      )
      const prefix = `\n\n[Attached ${file.name}]\n`
      const limit = Math.min(3500, 4000 - input.length - existingLength - prefix.length)
      if (limit < 1 || !contents.trim()) {
        toast.error('The export is empty or your draft has no room for an attachment.')
        resolve?.(undefined)
        return
      }
      const excerpt = contents.slice(0, limit)
      fileContents.current.set(file.name, excerpt)
      if (contents.length > limit) toast.info(`The first ${limit} characters were attached.`)
      resolve?.(file.name)
    } catch {
      toast.error('Unable to read that file.')
      resolve?.(undefined)
    } finally {
      setReading(false)
    }
  }

  async function sendPrompt(
    content: string,
    options: { attachments: string[]; model?: { key: string; name: string }; effort: string }
  ) {
    const expanded = content.replace(
      /(^|\s)\/(workout|nutrition|recovery|progress)(?=\s|$)/gi,
      (match, prefix: string, command: string) =>
        `${prefix}${commandPrompts[command.toLowerCase()] ?? match}`
    )
    const attachedText = options.attachments
      .map((name) => {
        const text = fileContents.current.get(name)
        return text === undefined ? '' : `\n\n[Attached ${name}]\n${text}`
      })
      .join('')
    const message = `${expanded}${attachedText}`.trim()
    if (message.length > 4000) {
      toast.error('Shorten your prompt or remove an attachment before sending.')
      return false
    }

    const sent = await send(message)
    if (sent) fileContents.current.clear()
    return sent
  }

  return (
    <footer className="coach-footer">
      <div className="coach-prompt-wrap">
        <input
          hidden
          ref={fileRef}
          type="file"
          accept=".txt,.csv,.json,text/plain,text/csv,application/json"
          onChange={(event) => {
            void readFile(event.target.files?.[0])
            event.currentTarget.value = ''
          }}
        />
        <PromptBar
          placeholder={voice.isListening ? 'Listening…' : 'Ask your AI Coach anything…'}
          sources={sources}
          commands={commands}
          models={[]}
          efforts={[]}
          maxLength={4000}
          value={input}
          onValueChange={setInput}
          listening={voice.isListening}
          busy={busy || reading}
          onSend={sendPrompt}
          onAttach={selectFile}
          onDictateStart={() => voice.startListening()}
          onDictateStop={({ reason }) => {
            if (reason === 'cancel') voice.abortListening()
            else if (reason !== 'external') voice.stopListening()
          }}
          dictateProps={{
            size: 30,
            shape: 'pill',
            reach: 8,
            showTime: true,
            waveform: true,
            slideToCancel: true,
            cancelDistance: 64,
            reactive: 'simulated',
            accentColor: '#83d8ff',
            iconColor: '#a8b7cc',
            background: '#1c2635',
            disabled: busy || reading,
          }}
          background="#141b25"
          color="#edf4ff"
          menuBackground="#202733"
          sparkColor="#48c8ff"
          sparkBoost={0.7}
          width={900}
          radius={18}
          maxRows={5}
          className="coach-promptbar"
        />
        <p className="coach-disclaimer">
          General wellness guidance. For pain, injury or medical concerns, consult a qualified health
          professional.
        </p>
      </div>
    </footer>
  )
}
