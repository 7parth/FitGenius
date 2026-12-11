import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronLeft, Check, Sparkles } from 'lucide-react'
import { api, getErrorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { BrandLogo, BrandMark } from '@/components/brand/BrandLogo'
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

const easeExpo = [0.22, 1, 0.36, 1] as const

export default function OnboardingPage() {
  const navigate = useNavigate()
  const account = useAuthStore((s) => s.user)
  const osReduce = useReducedMotion()
  const [journey, setJourney] = useState<Journey | null>(null)
  const [step, setStep] = useState(-1)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [phaseSeq, setPhaseSeq] = useState(0)
  const [prevScene, setPrevScene] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, Answer>>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [editing, setEditing] = useState(false)
  const [reward, setReward] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const lastSceneRef = useRef<string>('landing')

  const reduceMotion = Boolean(osReduce || answers.environment.reduced_motion)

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
        const initialStep = data.started
          ? chapters.findIndex(([key]) => key === data.current)
          : -1
        lastSceneRef.current = scenes[initialStep + 1] ?? 'landing'
        setJourney(data)
        setAnswers(
          Object.fromEntries(
            Object.entries(initial).map(([key, defaults]) => [
              key,
              { ...defaults, ...data.defaults?.[key], ...data.answers[key] },
            ]),
          ),
        )
        setStep(initialStep)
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

  // Preload the next phase backdrop so phase-to-phase crossfades are seamless
  useEffect(() => {
    const upcoming = scenes[step + 2]
    if (!upcoming) return
    const img = new Image()
    img.src = '/assets/onboarding/' + upcoming + '/scene.webp'
  }, [step])

  const chapter = chapters[step]?.[0]
  const scene = scenes[step + 1] ?? 'landing'
  const landing = step < 0
  const reveal = step === 6

  const move = (index: number) => {
    const nextScene = scenes[index + 1] ?? 'landing'
    if (lastSceneRef.current !== scene) {
      lastSceneRef.current = scene
    }
    if (nextScene !== scene) {
      setPrevScene(scene)
      lastSceneRef.current = nextScene
    }
    setDirection(index < step ? -1 : 1)
    setPhaseSeq((seq) => seq + 1)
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
        <div className="flex flex-col items-center gap-3">
          <BrandMark theme="tile" className="h-11 w-11" />
          <p role="status">{error || 'Opening your journey…'}</p>
          {error && (
            <button onClick={() => setReload((v) => v + 1)}>Try again</button>
          )}
        </div>
      </main>
    )

  const savedCount = Object.keys(journey.answers).length
  const visualRatio = Math.min(100, Math.max(0, Math.round(((step + 1) / chapters.length) * 100)))

  return (
    <main
      data-scene={scene}
      data-phase-dir={direction > 0 ? 'forward' : 'back'}
      data-busy={busy ? 'true' : undefined}
      className={'journey ' + (landing || reveal ? 'journey-wide' : '')}
      data-reduce={Boolean(answers.environment.reduced_motion)}
    >
      {prevScene && prevScene !== scene && !reduceMotion && (
        <motion.div
          key={`prev-${prevScene}-${phaseSeq}`}
          className="journey-photo journey-photo--outgoing"
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: 0, scale: direction > 0 ? 1.04 : 0.98 }}
          transition={{ duration: 0.6, ease: easeExpo }}
          style={{
            backgroundImage: 'url(/assets/onboarding/' + prevScene + '/scene.webp)',
          }}
          aria-hidden="true"
        />
      )}

      <motion.div
        className="journey-photo"
        key={`scene-${scene}`}
        initial={
          reduceMotion
            ? false
            : {
                opacity: prevScene ? 0 : 0.2,
                scale: prevScene ? (direction > 0 ? 1.055 : 1.02) : 1.03,
              }
        }
        animate={{ opacity: 1, scale: 1 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                opacity: { duration: 0.62, ease: easeExpo },
                scale: { duration: 0.88, ease: easeExpo },
              }
        }
        style={{
          backgroundImage: 'url(/assets/onboarding/' + scene + '/scene.webp)',
        }}
        aria-hidden="true"
      />

      {!reduceMotion && phaseSeq > 0 && (
        <div
          key={`veil-${phaseSeq}`}
          className={`journey-veil ${reveal ? 'journey-veil--reveal' : direction > 0 ? 'journey-veil--forward' : 'journey-veil--back'}`}
          aria-hidden="true"
        />
      )}

      <header>
        <span className="journey-brand">
          <BrandLogo theme="dark" variant="pill" size="xs" />
        </span>
        {!landing && (
          <motion.span
            key={`xp-${journey.xp}`}
            className="journey-xp"
            initial={reduceMotion ? false : { scale: 1.12, opacity: 0.75 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.35, ease: easeExpo }}
          >
            <Sparkles size={14} /> {journey.xp} XP
          </motion.span>
        )}
      </header>

      <motion.form
        onSubmit={next}
        className="journey-content"
        key={step}
        initial={
          reduceMotion
            ? false
            : {
                opacity: 0,
                x: phaseSeq === 0 ? 0 : direction * 26,
                y: phaseSeq === 0 ? 10 : 0,
              }
        }
        animate={{
          opacity: busy ? 0.84 : 1,
          x: 0,
          y: 0,
        }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { duration: 0.42, ease: easeExpo }
        }
      >
        {!landing && !reveal && (
          <div className="journey-progress">
            <div className="journey-progress-row">
              <span>
                Chapter {step + 1} of 6 · {chapters[step][1]}
              </span>
              <span className="journey-pips" aria-hidden="true">
                {chapters.map(([key], idx) => (
                  <span
                    key={key}
                    className={`journey-pip ${
                      idx === step
                        ? 'is-active'
                        : idx < step || key in journey.answers
                          ? 'is-done'
                          : ''
                    }`}
                  />
                ))}
              </span>
            </div>
            <progress
              className="journey-progress-sr"
              value={savedCount}
              max={6}
              aria-label="Saved chapters"
            />
            <div className="journey-meter" aria-hidden="true">
              <div
                className="journey-meter-fill"
                style={{ '--meter-w': `${visualRatio}%` } as CSSProperties}
              />
            </div>
          </div>
        )}

        <motion.h1
          tabIndex={-1}
          ref={heading}
          initial={reduceMotion ? false : { opacity: 0, y: reveal ? 16 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : reveal ? 0.55 : 0.36, delay: reduceMotion ? 0 : 0.05, ease: easeExpo }}
        >
          {landing
            ? 'YOUR STORY STARTS NOW.'
            : reveal
              ? 'YOUR FOUNDATION IS BUILT.'
              : chapters[step][2]}
        </motion.h1>

        <motion.p
          className="journey-intro"
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.36, delay: reduceMotion ? 0 : 0.1, ease: easeExpo }}
        >
          {landing
            ? "Every great transformation begins with a decision. Your body has untapped potential. It's time to discover what you're capable of."
            : reveal
              ? 'Your journey begins now.'
              : chapters[step][3]}
        </motion.p>

        {reveal && (
          <motion.div
            className="journey-identity"
            initial={reduceMotion ? false : { opacity: 0, x: -12, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.48, delay: reduceMotion ? 0 : 0.18, ease: easeExpo }}
          >
            <Check />
            <div>
              <small>{account?.display_name}</small>
              <strong>{journey.identity}</strong>
              <span>
                {journey.xp} XP · {journey.badges.length} achievements
              </span>
            </div>
          </motion.div>
        )}

        {chapter && (
          <motion.fieldset
            disabled={busy}
            className="journey-fields"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.38, delay: reduceMotion ? 0 : 0.14, ease: easeExpo }}
          >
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
          </motion.fieldset>
        )}

        <AnimatePresence mode="sync">
          {reward && (
            <motion.p
              key={reward}
              className="journey-award"
              role="status"
              initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.32, ease: easeExpo }}
            >
              {reward}
            </motion.p>
          )}
        </AnimatePresence>

        {error && (
          <motion.p
            role="alert"
            className="journey-error"
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.22 }}
          >
            {error}
          </motion.p>
        )}

        <motion.footer
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.36, delay: reduceMotion ? 0 : reveal ? 0.28 : 0.18, ease: easeExpo }}
        >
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
        </motion.footer>
      </motion.form>
    </main>
  )
}
