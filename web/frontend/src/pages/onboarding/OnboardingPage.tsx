import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronLeft, Check, Zap } from 'lucide-react'
import { api, getErrorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { chapters, initial, type Answer, type Journey } from './chapters'
import { ChapterFields } from './ChapterFields'
import './journey.css'

const base = '/onboarding'
const scenes = [
  'landing',
  'discover',
  'missions',
  'training',
  'environment',
  'nutrition',
  'review',
  'reveal',
]

export default function OnboardingPage() {
  const navigate = useNavigate()
  const account = useAuthStore((s) => s.user)
  const [journey, setJourney] = useState<Journey | null>(null)
  const [step, setStep] = useState(-1)
  const [answers, setAnswers] = useState<Record<string, Answer>>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [editing, setEditing] = useState(false)
  const [reward, setReward] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    api
      .get<Journey>(base + '/me', { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        if (data.completed) {
          const { user, setUser } = useAuthStore.getState()
          if (user) setUser({ ...user, onboarding_completed: true })
          navigate('/dashboard', { replace: true })
          return
        }
        setJourney(data)
        setAnswers(
          Object.fromEntries(
            Object.entries(initial).map(([key, defaults]) => [
              key,
              { ...defaults, ...data.defaults?.[key], ...data.answers[key] },
            ]),
          ),
        )
        setStep(
          data.started
            ? chapters.findIndex(([key]) => key === data.current)
            : -1,
        )
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(getErrorMessage(e))
      })
    return () => controller.abort()
  }, [navigate, reload, account?.id])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step])
  const chapter = chapters[step]?.[0]
  const scene = scenes[step + 1]
  const landing = step < 0
  const reveal = step === 6
  const move = (index: number) => {
    setError('')
    setReward('')
    setStep(index)
  }
  async function next(event: FormEvent) {
    event.preventDefault()
    if (busy || !journey) return
    if (reveal) return navigate('/dashboard', { replace: true })
    if (chapter === 'mission' && !answers.mission.goal)
      return setError('Choose your primary goal.')
    if (chapter === 'training' && !(answers.training.days as string[]).length)
      return setError('Select at least one training day.')
    setBusy(true)
    setError('')
    try {
      if (chapter === 'review') await api.post(base + '/validate')
      const { data } = landing
        ? await api.post<Journey>(base + '/start')
        : chapter === 'review'
          ? await api.post<Journey>(base + '/complete')
          : await api.put<Journey>(
              base + '/chapter/' + chapter,
              answers[chapter],
            )
      setJourney(data)
      if (data.completed) {
        const { user, setUser } = useAuthStore.getState()
        if (user) setUser({ ...user, onboarding_completed: true })
        move(6)
      } else {
        const index = landing
          ? chapters.findIndex(([key]) => key === data.current)
          : editing
            ? 5
            : step + 1
        move(index)
        setEditing(false)
      }
      if (data.xp > journey.xp)
        setReward(
          data.badges[data.badges.length - 1] +
            ' · +' +
            (data.xp - journey.xp) +
            ' XP',
        )
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  if (!journey)
    return (
      <main className="journey journey-loading">
        <p role="status">{error || 'Opening your journey…'}</p>
        {error && (
          <button onClick={() => setReload((v) => v + 1)}>Try again</button>
        )}
      </main>
    )
  return (
    <main
      data-scene={scene}
      className={'journey ' + (landing || reveal ? 'journey-wide' : '')}
      data-reduce={Boolean(answers.environment.reduced_motion)}
    >
      <div
        className="journey-photo"
        key={scene}
        style={{
          backgroundImage: 'url(/assets/onboarding/' + scene + '/scene.webp)',
        }}
        aria-hidden="true"
      />
      <header>
        <span className="journey-brand">
          <Zap size={21} fill="currentColor" /> FitGenius
        </span>
        {!landing && (
          <span className="journey-xp">
            <Zap size={14} /> {journey.xp} XP
          </span>
        )}
      </header>
      <form onSubmit={next} className="journey-content" key={step}>
        {!landing && !reveal && (
          <div className="journey-progress">
            <span>
              Chapter {step + 1} of 6 · {chapters[step][1]}
            </span>
            <progress
              value={Object.keys(journey.answers).length}
              max={6}
              aria-label="Saved chapters"
            />
          </div>
        )}
        <h1 tabIndex={-1} ref={heading}>
          {landing
            ? 'YOUR STORY STARTS NOW.'
            : reveal
              ? 'YOUR FOUNDATION IS BUILT.'
              : chapters[step][2]}
        </h1>
        <p className="journey-intro">
          {landing
            ? "Every great transformation begins with a decision. Your body has untapped potential. It's time to discover what you're capable of."
            : reveal
              ? 'Your journey begins now.'
              : chapters[step][3]}
        </p>
        {reveal && (
          <div className="journey-identity">
            <Check />
            <div>
              <small>{account?.display_name}</small>
              <strong>{journey.identity}</strong>
              <span>
                {journey.xp} XP · {journey.badges.length} achievements
              </span>
            </div>
          </div>
        )}
        {chapter && (
          <fieldset disabled={busy} className="journey-fields">
            <ChapterFields
              chapter={chapter}
              answers={answers[chapter] ?? {}}
              change={(value) =>
                setAnswers((old) => ({ ...old, [chapter]: value }))
              }
              journey={journey}
              edit={(i) => {
                setEditing(true)
                move(i)
              }}
            />
          </fieldset>
        )}
        {reward && (
          <p className="journey-award" role="status">
            {reward}
          </p>
        )}
        {error && (
          <p role="alert" className="journey-error">
            {error}
          </p>
        )}
        <footer>
          {step >= 0 && !reveal && (
            <button
              type="button"
              className="journey-back"
              disabled={busy}
              onClick={() => {
                move(editing ? 5 : step - 1)
                setEditing(false)
              }}
            >
              <ChevronLeft size={16} /> Back
            </button>
          )}
          <button type="submit" className="journey-next" disabled={busy}>
            {busy
              ? 'Saving…'
              : landing
                ? 'BEGIN YOUR JOURNEY'
                : reveal
                  ? 'ENTER FITGENIUS'
                  : step === 5
                    ? 'Complete my profile'
                    : editing
                      ? 'Save changes'
                      : 'Save and continue'}
            <ArrowRight size={18} />
          </button>
        </footer>
      </form>
    </main>
  )
}
