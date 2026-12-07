import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  Apple,
  ArrowUpRight,
  Dumbbell,
  History,
  ListPlus,
  MessageCircle,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { api, getErrorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { useVoice } from '@/hooks/useVoice'
import { Modal } from '@/components/ui/Modal'
import { toast } from '@/components/ui/Toast'
import { CoachComposer } from '@/components/coach/CoachComposer'
import { CoachHero } from '@/components/coach/CoachHero'
import { CoachMessage, type Message } from '@/components/coach/CoachMessage'
import { CoachSidebar } from '@/components/coach/CoachSidebar'
import { CoachTelemetry } from '@/components/coach/CoachTelemetry'
import { useCoachContext } from '@/components/coach/useCoachContext'
import './coach.css'

interface Conversation {
  id: string
  title: string
  message_count: number
  last_message_at: string | null
}
interface Reply {
  conversation_id: string
  reply: string
  engine: string | null
}

const prompts = [
  {
    label: 'Adjust for knee discomfort',
    icon: Activity,
    text: 'I have knee discomfort. How can I adapt my workout safely?',
  },
  {
    label: 'Post-workout meal ideas',
    icon: Apple,
    text: 'Suggest a post-workout meal that supports recovery.',
  },
  {
    label: 'Analyze weekly progress',
    icon: TrendingUp,
    text: 'Review my recent workouts and suggest one practical progression.',
  },
  { label: 'Build a warm-up', icon: Dumbbell, text: 'Give me a short warm-up for my next workout.' },
]

export default function CoachPage() {
  const client = useQueryClient()
  const name = useAuthStore((s) => s.user?.display_name) || 'You'
  const context = useCoachContext()
  const [id, setId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [provider, setProvider] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'history' | 'telemetry' | null>(null)
  const [voiceReplies, setVoiceReplies] = useState(false)
  const [showPrompts, setShowPrompts] = useState(false)
  const [draftKey, setDraftKey] = useState(0)
  const log = useRef<HTMLDivElement>(null)
  const inFlight = useRef(false)
  const voice = useVoice({
    onResult: (text, final) => {
      if (final && !inFlight.current) setInput((prev) => (prev + (prev ? ' ' : '') + text).slice(0, 4000))
    },
    onError: (message) => toast.error(message),
  })
  const history = useQuery({
    queryKey: ['coach-conversations'],
    queryFn: () => api.get<Conversation[]>('/coach/conversations').then((r) => r.data),
  })

  function changeSession(nextId: string | null, nextMessages: Message[]) {
    setId(nextId)
    setMessages(nextMessages)
    setInput('')
    setProvider(null)
    setShowPrompts(false)
    setDialog(null)
    setDraftKey((k) => k + 1)
    voice.cancelSpeech()
    if (voice.isListening) voice.stopListening()
  }

  const restore = useMutation({
    mutationFn: (selected: string) =>
      api
        .get<{ id: string; messages: Omit<Message, 'localId'>[] }>(`/coach/conversations/${selected}`)
        .then((r) => r.data),
    onSuccess: (data) =>
      changeSession(
        data.id,
        data.messages.map((m, index) => ({ ...m, localId: `${data.id}-${index}` }))
      ),
    onError: (error) => toast.error(getErrorMessage(error)),
  })
  const archive = useMutation({
    mutationFn: (selected: string) => api.delete(`/coach/conversations/${selected}`),
    onSuccess: (_, selected) => {
      if (selected === id) changeSession(null, [])
      void client.invalidateQueries({ queryKey: ['coach-conversations'] })
      toast.info('Conversation deleted.')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })
  const send = useMutation({
    mutationFn: ({
      content,
      conversation_id,
    }: {
      content: string
      conversation_id: string | null
      localId: string
    }) => api.post<Reply>('/coach/message', { content, conversation_id }).then((r) => r.data),
    onMutate: ({ content, localId }) =>
      setMessages((prev) => [...prev, { role: 'user', content, ts: new Date().toISOString(), localId }]),
    onSuccess: (data) => {
      setId(data.conversation_id)
      setProvider(data.engine)
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          ts: new Date().toISOString(),
          localId: crypto.randomUUID(),
        },
      ])
      void client.invalidateQueries({ queryKey: ['coach-conversations'] })
      if (voiceReplies) voice.speak(data.reply)
    },
    onError: (error, { localId }) => {
      setMessages((prev) => prev.filter((m) => m.localId !== localId))
      toast.error(getErrorMessage(error))
    },
  })
  const busy = send.isPending || restore.isPending || archive.isPending
  const submit = async (content: string) => {
    if (busy || inFlight.current || !content.trim()) return false
    inFlight.current = true
    setShowPrompts(false)
    try {
      await send.mutateAsync({ content: content.trim(), conversation_id: id, localId: crypto.randomUUID() })
      return true
    } catch {
      return false
    } finally {
      inFlight.current = false
    }
  }

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages, send.isPending])

  async function refresh() {
    try {
      await Promise.all([context.refresh(), history.refetch({ throwOnError: true })])
      toast.success('Coaching data refreshed.')
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  const offline = provider ? /simulated|offline/i.test(provider) : context.engine.data?.active === false
  const promptButtons = prompts.map(({ icon: Icon, label, text }) => (
    <button key={label} disabled={busy} onClick={() => void submit(text)}>
      <Icon />
      <span>{label}</span>
      <ArrowUpRight />
    </button>
  ))
  return (
    <div className="coach-page">
      <div className="coach-primary">
        <CoachHero busy={busy} onPrompt={(text) => void submit(text)} />
        <section className="coach-chat coach-card" aria-label="Coaching conversation">
          <header className="coach-toolbar">
            <div className="coach-toolbar-title">
              <MessageCircle />
              <div>
                <h2>Conversation</h2>
                {offline && <small>Offline response mode</small>}
              </div>
            </div>
            <div className="coach-tools">
              {messages.length > 0 && (
                <button
                  className="coach-icon-btn"
                  aria-label="Quick prompts"
                  title="Quick prompts"
                  aria-expanded={showPrompts}
                  onClick={() => setShowPrompts(!showPrompts)}
                >
                  <ListPlus />
                </button>
              )}
              <button
                className="coach-icon-btn"
                aria-label="Session telemetry log"
                title="Session telemetry log"
                onClick={() => setDialog('telemetry')}
              >
                <Activity />
              </button>
              <button
                className="coach-icon-btn"
                aria-label="Conversation history"
                title="Conversation history"
                disabled={busy}
                onClick={() => setDialog('history')}
              >
                <History />
              </button>
              <button
                className="coach-icon-btn"
                disabled={!('speechSynthesis' in window)}
                aria-label={voiceReplies ? 'Mute coach voice replies' : 'Enable coach voice replies'}
                aria-pressed={voiceReplies}
                title="Voice replies"
                onClick={() => {
                  if (voiceReplies) voice.cancelSpeech()
                  setVoiceReplies(!voiceReplies)
                }}
              >
                {voiceReplies ? <Volume2 /> : <VolumeX />}
              </button>
              <button
                className="coach-icon-btn"
                aria-label="Refresh data"
                title="Refresh data"
                disabled={context.refreshing || history.isFetching}
                onClick={() => void refresh()}
              >
                <RefreshCw />
              </button>
              <button className="coach-action" disabled={busy} onClick={() => changeSession(null, [])}>
                <Plus />
                New chat
              </button>
            </div>
          </header>
          <div className="coach-log" role="log" aria-label="Conversation messages" ref={log}>
            {!messages.length && (
              <div className="coach-welcome">
                <span className="coach-avatar welcome-avatar" aria-hidden="true">
                  <Zap />
                </span>
                <h3>What would you like to work on?</h3>
                <p>Start with a question about your training, nutrition or recovery.</p>
                <div className="coach-starters">{promptButtons}</div>
              </div>
            )}
            {messages.map((message) => (
              <CoachMessage
                key={message.localId}
                message={message}
                name={name}
                busy={busy}
                customize={(text) =>
                  void submit(`Please customize this routine for me:\n${text}`.slice(0, 4000))
                }
              />
            ))}
            {send.isPending && (
              <p className="coach-thinking" role="status">
                <span />
                Coach is thinking…
              </p>
            )}
          </div>
          {messages.length > 0 && showPrompts && (
            <div className="coach-followups">
              <div className="coach-starters">{promptButtons}</div>
            </div>
          )}
          <CoachComposer
            key={draftKey}
            input={input}
            setInput={setInput}
            voice={voice}
            busy={busy}
            send={submit}
          />
        </section>
      </div>
      <CoachSidebar context={context} openTelemetry={() => setDialog('telemetry')} />
      <Modal isOpen={dialog === 'telemetry'} title="Session telemetry" onClose={() => setDialog(null)}>
        <CoachTelemetry context={context} name={name} provider={provider} />
      </Modal>
      <Modal isOpen={dialog === 'history'} title="Conversation history" onClose={() => setDialog(null)}>
        <div className="coach-modal-scroll coach-history">
          <button className="coach-action" disabled={busy} onClick={() => changeSession(null, [])}>
            <Plus />
            Start a new chat
          </button>
          {history.isLoading ? (
            <p>Loading conversations…</p>
          ) : history.isError ? (
            <p>
              Could not load history.{' '}
              <button className="coach-action" onClick={() => void history.refetch()}>
                Retry
              </button>
            </p>
          ) : history.data?.length ? (
            history.data.map((c) => (
              <div key={c.id} className="coach-history-row">
                <button
                  disabled={busy}
                  aria-current={c.id === id || undefined}
                  onClick={() => restore.mutate(c.id)}
                >
                  <b>{c.title}</b>
                  <small>
                    {c.message_count} messages
                    {c.last_message_at && ` · ${new Date(c.last_message_at).toLocaleDateString()}`}
                  </small>
                </button>
                <button
                  className="coach-icon-btn"
                  disabled={busy}
                  aria-label={`Delete conversation ${c.title}`}
                  onClick={() => archive.mutate(c.id)}
                >
                  <Trash2 />
                </button>
              </div>
            ))
          ) : (
            <p>No saved conversations yet.</p>
          )}
          {restore.isPending && <p role="status">Opening conversation…</p>}
        </div>
      </Modal>
    </div>
  )
}
