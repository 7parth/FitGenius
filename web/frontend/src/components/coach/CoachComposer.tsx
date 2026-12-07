import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Mic, MicOff, Paperclip, X } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import type { UseVoiceReturn } from '@/hooks/useVoice'

interface Props {
  input: string
  setInput: (value: string) => void
  busy: boolean
  voice: UseVoiceReturn
  send: (content: string) => Promise<boolean>
}

export function CoachComposer({ input, setInput, busy, voice, send }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const [attachment, setAttachment] = useState<{ name: string; text: string } | null>(null)
  const [reading, setReading] = useState(false)
  const suffix = attachment ? `\n\n[Attached ${attachment.name}]\n${attachment.text}` : ''
  const maxText = 4000 - suffix.length
  const locked = busy || reading

  useEffect(() => {
    const field = textRef.current
    if (field) {
      field.style.height = 'auto'
      field.style.height = Math.min(field.scrollHeight, 104) + 'px'
    }
  }, [input])

  async function attach(file?: File) {
    if (!file) return
    if (!/\.(txt|csv|json)$/i.test(file.name)) return toast.error('Choose a TXT, CSV or JSON export.')
    if (file.size > 50_000) return toast.error('Choose a file smaller than 50 KB.')
    setReading(true)
    try {
      const contents = await file.text()
      const limit = Math.min(3500, 4000 - input.length - file.name.length - '\n\n[Attached ]\n'.length)
      if (limit < 1 || !contents.trim())
        return toast.error('The export is empty or your draft has no room for an attachment.')
      setAttachment({ name: file.name, text: contents.slice(0, limit) })
      if (contents.length > limit) toast.info(`The first ${limit} characters were attached.`)
    } catch {
      toast.error('Unable to read that file.')
    } finally {
      setReading(false)
    }
  }

  async function submit() {
    if (locked || input.length > maxText) return
    const content = (input + suffix).trim()
    if (!content) return
    if (voice.isListening) voice.stopListening()
    if (await send(content)) {
      setInput('')
      setAttachment(null)
    }
    textRef.current?.focus()
  }

  return (
    <footer className="coach-footer">
      {attachment && (
        <div className="coach-attachment">
          <details>
            <summary>{attachment.name}</summary>
            <textarea
              aria-label="Attached file contents"
              value={attachment.text}
              readOnly={locked}
              maxLength={Math.max(0, maxText - input.length + attachment.text.length)}
              onChange={(e) => setAttachment({ ...attachment, text: e.target.value })}
            />
          </details>
          <button disabled={locked} aria-label="Remove attachment" onClick={() => setAttachment(null)}>
            <X size={16} />
          </button>
        </div>
      )}
      <form
        className="coach-composer"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <input
          hidden
          ref={fileRef}
          type="file"
          accept=".txt,.csv,.json,text/plain,text/csv,application/json"
          onChange={(e) => {
            void attach(e.target.files?.[0])
            e.currentTarget.value = ''
          }}
        />
        <button
          type="button"
          className="coach-icon-btn"
          title="Attach TXT, CSV or JSON"
          aria-label="Attach telemetry text or CSV"
          disabled={locked}
          onClick={() => fileRef.current?.click()}
        >
          <Paperclip />
        </button>
        <textarea
          ref={textRef}
          rows={1}
          aria-label="Message Coach FitGenius"
          placeholder="Ask your AI Coach anything…"
          value={input}
          maxLength={maxText}
          readOnly={locked}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              e.nativeEvent.keyCode !== 229
            ) {
              e.preventDefault()
              void submit()
            }
          }}
        />
        <button
          type="button"
          className="coach-icon-btn"
          disabled={!voice.isSupported || locked}
          aria-label={voice.isListening ? 'Stop voice input' : 'Use voice input'}
          aria-pressed={voice.isListening}
          title={voice.isSupported ? 'Voice input' : 'Voice input unavailable in this browser'}
          onClick={voice.toggleListening}
        >
          {voice.isListening ? <MicOff /> : <Mic />}
        </button>
        <button
          className="coach-send"
          type="submit"
          disabled={locked || !(input.trim() || attachment) || input.length > maxText}
          aria-label="Send message"
        >
          <ArrowUp />
        </button>
      </form>
      {input.length > maxText && (
        <p role="alert">Shorten the message to {maxText} characters to include the attachment.</p>
      )}
      <p className="coach-disclaimer">
        General wellness guidance. For pain, injury or medical concerns, consult a qualified health
        professional.
      </p>
    </footer>
  )
}
