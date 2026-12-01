import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { POSE_CONNECTIONS, Pose, type Results } from '@mediapipe/pose'
import { api } from '@/lib/api'
import { useAccessibilityStore } from '@/store/accessibilityStore'
import { useVoice } from '@/hooks/useVoice'
import { EXERCISE_CONFIG, EXERCISE_DEFINITIONS, RepEngine, type PoseModelKey, type TechniqueCue } from '@/lib/pose'

/** Static five-key fallback shown when the Exercise API request fails (Requirement 2.2). */
const FALLBACK_EXERCISES: CatalogEntry[] = [
  { key: 'squat', name: 'Squat', equipment: [], fromApi: false },
  { key: 'push_up', name: 'Push-Up', equipment: ['bodyweight'], fromApi: false },
  { key: 'bicep_curl', name: 'Bicep Curl', equipment: ['dumbbells'], fromApi: false },
  { key: 'shoulder_press', name: 'Shoulder Press', equipment: ['dumbbells'], fromApi: false },
  { key: 'lunge', name: 'Lunge', equipment: [], fromApi: false },
]

/** A pose-supported exercise row as returned by the Exercise API. */
type PoseExerciseRow = {
  id?: string
  name: string
  pose_model_key: string | null
  equipment_required?: string[]
}

/** A resolved catalog entry: API row mapped onto an engine definition. */
type CatalogEntry = {
  key: PoseModelKey
  name: string
  equipment: string[]
  fromApi: boolean
}

/**
 * Aggregate-only set record sent to `POST /pose/sessions/record`
 * (Requirements 6.1, 7.1): numbers, an exercise key, and feedback text.
 * Never landmarks, canvas data, or video blobs.
 */
type SaveSetPayload = {
  session_exercise_id: string | null
  exercise_key: PoseModelKey
  set_number: number
  reps_completed: number
  pose_score: number
  feedback: string
}

/** Fallback cue shown before the engine emits anything. */
const DEFAULT_CUE = 'Start camera and show your full body'

/** Exact text for the engine's visibility (tracking lost) cue. Requirement 5.5. */
const VISIBILITY_CUE_TEXT = 'Step back until your full body is visible'

/** Minimum gap between spoken cues, in milliseconds. Requirement 5.6. */
const VOICE_COOLDOWN_MS = 5000

/** Priority assigned to phase-neutral cues (lowest importance). */
const NEUTRAL_CUE_PRIORITY = 4

export default function PoseAnalysisPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const poseRef = useRef<Pose | null>(null)
  const frameRef = useRef<number | null>(null)
  const sessionExerciseRef = useRef<string | null>(null)
  const sessionIdRef = useRef<string | null>(null)
  /** Per-exercise rep-counting engine; recreated whenever `exerciseKey` changes. */
  const engineRef = useRef<RepEngine | null>(null)
  /** Latest full engine cue (id/text/priority) — read by the voice throttle. */
  const cueRef = useRef<TechniqueCue | null>(null)
  /** Text of the last spoken cue (repeat suppression). */
  const lastSpokenTextRef = useRef('')
  /** Timestamp of the last speak() call (5 s cooldown). */
  const lastSpokenAtRef = useRef(0)
  /** Priority of the last spoken cue (lower number = more important). */
  const lastSpokenPriorityRef = useRef<number | null>(null)
  const queryClient = useQueryClient()
  /** Text-to-speech via the shared Web Speech hook (Requirement 5.6). */
  const { speak, cancelSpeech, isSupported: voiceSupported } = useVoice()
  /** Accessibility profile: reduced-motion users get no auto-speak (AC 7.2). */
  const reducedMotion = useAccessibilityStore(state => state.profile?.reduced_motion ?? false)
  const [exerciseKey, setExerciseKey] = useState<PoseModelKey>('squat')
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [paused, setPaused] = useState(false)
  const [voiceActive, setVoiceActive] = useState(false)
  const [reps, setReps] = useState(0)
  const [setNumber, setSetNumber] = useState(1)
  const [score, setScore] = useState(0)
  const [jointAngle, setJointAngle] = useState<number | null>(null)
  const [side, setSide] = useState<'left' | 'right' | null>(null)
  const [tracking, setTracking] = useState(false)
  const [cue, setCue] = useState(DEFAULT_CUE)
  const [rest, setRest] = useState(0)
  const [saved, setSaved] = useState(false)
  const [sessionEnded, setSessionEnded] = useState(false)
  /** Zero-rep guard warning (Requirement 6.1: no empty sets persisted). */
  const [saveWarning, setSaveWarning] = useState('')

  // ── Exercise catalog from the API (Requirements 2.1–2.6) ───────────────────
  const exerciseQuery = useQuery({
    queryKey: ['pose-exercises'],
    queryFn: () => api.get('/exercises', { params: { supports_pose: true, page_size: 100 } }).then(r => r.data.items as PoseExerciseRow[]),
  })

  const catalog: CatalogEntry[] = useMemo(() => {
    if (exerciseQuery.data) {
      const mapped: CatalogEntry[] = []
      for (const row of exerciseQuery.data) {
        const key = row.pose_model_key as PoseModelKey | null
        if (!key || !EXERCISE_DEFINITIONS[key]) {
          console.warn(`[pose] Exercise "${row.name}" has unsupported pose_model_key "${row.pose_model_key}" — omitted from the selector.`)
          continue
        }
        mapped.push({ key, name: row.name, equipment: row.equipment_required ?? [], fromApi: true })
      }
      if (mapped.length > 0) return mapped
    }
    return FALLBACK_EXERCISES
  }, [exerciseQuery.data])

  const currentEntry = catalog.find(entry => entry.key === exerciseKey) ?? catalog[0] ?? FALLBACK_EXERCISES[0]
  const definition = EXERCISE_DEFINITIONS[currentEntry.key]

  // History is a non-critical panel: the tolerant `.catch(() => [])` stays
  // HERE ONLY. The record mutation path has no such suppression.
  const { data: history = [] } = useQuery({
    queryKey: ['pose-history'],
    queryFn: () => api.get('/pose/sessions/history').then(response => response.data).catch(() => []),
  })

  /**
   * Build a fresh engine (rep count, phase, smoothing, side state all
   * reset) whenever the selected exercise changes. Requirement 4.8.
   */
  useEffect(() => {
    engineRef.current = new RepEngine(EXERCISE_CONFIG[exerciseKey])
    setReps(0)
    setScore(0)
    setJointAngle(null)
    setSide(null)
    setTracking(false)
    setCue(DEFAULT_CUE)
    cueRef.current = null
    lastSpokenTextRef.current = ''
    lastSpokenAtRef.current = 0
    lastSpokenPriorityRef.current = null
  }, [exerciseKey])

  const analyze = useCallback((results: Results) => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    const points = results.poseLandmarks
    if (!canvas || !context) return
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (canvas.width !== width * devicePixelRatio || canvas.height !== height * devicePixelRatio) {
      canvas.width = width * devicePixelRatio
      canvas.height = height * devicePixelRatio
    }
    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
    context.clearRect(0, 0, width, height)
    if (points?.length) {
      context.strokeStyle = '#00f0ff'
      context.lineWidth = 3
      context.shadowColor = '#00f0ff'
      context.shadowBlur = 9
      POSE_CONNECTIONS.forEach(([from, to]) => {
        const a = points[from], b = points[to]
        if ((a.visibility ?? 0) < 0.45 || (b.visibility ?? 0) < 0.45) return
        context.beginPath()
        context.moveTo((1 - a.x) * width, a.y * height)
        context.lineTo((1 - b.x) * width, b.y * height)
        context.stroke()
      })
      context.shadowBlur = 0
      context.fillStyle = '#4edea3'
      points.forEach(point => {
        if ((point.visibility ?? 0) < 0.45) return
        context.beginPath()
        context.arc((1 - point.x) * width, point.y * height, 4, 0, Math.PI * 2)
        context.fill()
      })
    }

    // Analysis is fully delegated to the RepEngine — the page holds no
    // phase or scoring state. The engine carries the exercise config, so
    // this callback has no closure over the exercise at all.
    const engine = engineRef.current
    if (!engine) return
    const video = videoRef.current
    const aspect =
      video && video.videoWidth > 0 && video.videoHeight > 0
        ? video.videoWidth / video.videoHeight
        : 16 / 9
    const output = engine.process({ landmarks: points ?? [], aspect })

    setReps(output.repCount)
    setScore(output.formScore)
    setJointAngle(output.angle)
    setSide(output.side)
    setTracking(output.tracking)

    // The engine owns rep counting, scoring, and cue selection. The full cue
    // object (with priority) is kept in a ref for the voice throttle; the
    // visibility cue always wins over depth/posture cues when tracking is
    // lost (Requirements 5.4, 5.5).
    if (output.tracking) {
      cueRef.current = output.cue
      setCue(output.cue?.text ?? 'Tracking — begin when ready')
    } else {
      cueRef.current = { id: 'visibility_lost', text: VISIBILITY_CUE_TEXT, priority: 1 }
      setCue(VISIBILITY_CUE_TEXT)
    }
  }, [])

  /**
   * Persist a completed set. Payload is aggregate-only (Requirement 7.1):
   * numbers and cue text — never landmarks, canvas data, or video.
   */
  const saveSet = useMutation<Record<string, unknown>, Error, SaveSetPayload>({
    mutationFn: async payload => {
      // No `.catch` here: record failures must surface (Requirement 6.4).
      const response = await api.post('/pose/sessions/record', payload)
      sessionExerciseRef.current = response.data.session_exercise_id
      sessionIdRef.current = response.data.session_id
      return response.data
    },
    onSuccess: () => {
      // Success: refresh history (Req 6.5), advance the set counter,
      // and clear the engine for the next set (Req 6.3).
      void queryClient.invalidateQueries({ queryKey: ['pose-history'] })
      setSetNumber(value => value + 1)
      engineRef.current?.reset()
      setReps(0)
      setScore(0)
      setJointAngle(null)
      setCue('Set saved — begin the next set when ready')
      cueRef.current = null
      setSaved(true)
      setRest(90)
    },
  })

  /**
   * Build the payload from the engine snapshot at click time (Task 13):
   * repCount, formScore, and the current cue text. A zero-rep snapshot
   * blocks saving with a warning instead of persisting an empty set.
   */
  const buildSavePayload = (): SaveSetPayload | null => {
    const snapshot = engineRef.current?.snapshot()
    if (!snapshot || snapshot.repCount === 0) return null
    return {
      session_exercise_id: sessionExerciseRef.current,
      exercise_key: exerciseKey,
      set_number: setNumber,
      reps_completed: snapshot.repCount,
      pose_score: snapshot.formScore,
      feedback: snapshot.cue?.text ?? cue,
    }
  }

  const completeSet = () => {
    if (saveSet.isPending || saved || sessionEnded) return
    const payload = buildSavePayload()
    if (!payload) {
      setSaveWarning('No reps were counted in this set. Nothing to save — reset the counter or complete at least one full rep first.')
      return
    }
    setSaveWarning('')
    saveSet.mutate(payload)
  }

  const startCamera = async () => {
    setCameraError('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access requires a secure connection (HTTPS or localhost) and a supported browser.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: 'user' } })
      streamRef.current = stream
      if (!videoRef.current) throw new Error('Video preview is unavailable')
      videoRef.current.srcObject = stream
      await videoRef.current.play()
      const pose = new Pose({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}` })
      pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, minDetectionConfidence: 0.55, minTrackingConfidence: 0.55 })
      pose.onResults(analyze)
      await pose.initialize()
      poseRef.current = pose
      setCameraActive(true)
    } catch (error) {
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
      setCameraError(error instanceof DOMException && error.name === 'NotAllowedError'
        ? 'Camera permission denied. Allow camera access in your browser settings.'
        : error instanceof DOMException && error.name === 'NotFoundError'
          ? 'No camera was found. Connect a camera and try again.'
          : error instanceof Error
            ? `Unable to start pose tracking: ${error.message}`
            : 'Unable to start pose tracking. Check camera access and your network connection.')
    }
  }

  const stopCamera = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    void poseRef.current?.close()
    poseRef.current = null
    setCameraActive(false)
  }, [])

  useEffect(() => {
    if (!cameraActive || paused || !poseRef.current || !videoRef.current) return
    let active = true
    const loop = async () => {
      if (!active || !poseRef.current || !videoRef.current) return
      if (videoRef.current.readyState >= 2) await poseRef.current.send({ image: videoRef.current }).catch(() => undefined)
      frameRef.current = requestAnimationFrame(loop)
    }
    frameRef.current = requestAnimationFrame(loop)
    return () => { active = false; if (frameRef.current !== null) cancelAnimationFrame(frameRef.current); frameRef.current = null }
  }, [cameraActive, paused])

  useEffect(() => {
    if (!rest || paused) return
    const timer = window.setInterval(() => setRest(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [rest, paused])

  // Voice cues (Requirement 5.6): speak at most once every 5 s, only when a
  // NEW cue text arrives, only while the camera and voice are both active,
  // and never for reduced-motion users (AC 7.2). A higher-priority cue
  // (lower priority number, e.g. the visibility cue) resets the cooldown
  // so it is spoken immediately. All bookkeeping lives in refs so this
  // effect never re-triggers itself.
  useEffect(() => {
    if (!voiceActive || !cameraActive || !cue || reducedMotion) return
    if (cue === lastSpokenTextRef.current) return
    const now = Date.now()
    const priority = cueRef.current?.priority ?? NEUTRAL_CUE_PRIORITY
    const isHigherPriority =
      lastSpokenPriorityRef.current !== null && priority < lastSpokenPriorityRef.current
    if (!isHigherPriority && now - lastSpokenAtRef.current < VOICE_COOLDOWN_MS) return
    lastSpokenTextRef.current = cue
    lastSpokenAtRef.current = now
    lastSpokenPriorityRef.current = priority
    speak(cue)
  }, [cue, voiceActive, cameraActive, reducedMotion, speak])

  // Turning voice cues off or stopping the camera halts any speech still
  // queued in the synthesizer.
  useEffect(() => {
    if (!voiceActive || !cameraActive) cancelSpeech()
  }, [voiceActive, cameraActive, cancelSpeech])

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop())
    void poseRef.current?.close()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  const endSession = async () => {
    stopCamera()
    if (sessionIdRef.current) await api.post(`/workouts/sessions/${sessionIdRef.current}/complete`).catch(() => undefined)
    setSessionEnded(true)
  }

  const changeExercise = (key: PoseModelKey) => {
    setExerciseKey(key)
    setSetNumber(1)
    setSaved(false)
    setSessionEnded(false)
    sessionExerciseRef.current = null
    sessionIdRef.current = null
  }

  const equipmentLabel = currentEntry.equipment.length ? currentEntry.equipment.join(', ').replace(/_/g, ' ') : 'No equipment'

  return <div className="flex flex-col gap-6 pb-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-primary font-label-sm uppercase tracking-widest">Computer vision studio</p><h1 className="text-3xl font-bold text-on-surface">Pose Tracker</h1><p className="mt-1 text-on-surface-variant">Live form cues, automatic rep counting, and saved set scores. Camera frames are processed in your browser.</p></div>
      <div className="flex flex-col items-start gap-1">
        <label className="text-sm text-on-surface-variant">Exercise
          <select aria-label="Select exercise" value={currentEntry.key} onChange={event => changeExercise(event.target.value as PoseModelKey)} disabled={exerciseQuery.isLoading} className="ml-3 rounded-lg bg-surface-container-high px-3 py-2 text-on-surface">
            {exerciseQuery.isLoading ? <option>Loading exercises…</option> : catalog.map(entry => <option key={entry.key} value={entry.key}>{entry.name}{entry.equipment.length ? ` (${entry.equipment.join(', ').replace(/_/g, ' ')})` : ''}</option>)}
          </select>
        </label>
        <span className="rounded-full bg-secondary-container/20 px-3 py-1 text-xs font-semibold text-secondary" role="status">📷 {definition.cameraAngle}</span>
        {exerciseQuery.isError && <p role="alert" className="flex items-center gap-2 text-sm text-error">Could not load the exercise catalog — showing the default set.<button type="button" onClick={() => void exerciseQuery.refetch()} className="rounded-lg bg-error-container px-3 py-1 font-semibold text-on-error-container">Retry</button></p>}
      </div>
    </header>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,1fr)]">
      <section className="flex flex-col gap-4">
        <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface-container-lowest">
          <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          {!cameraActive && <div className="absolute inset-0 grid place-content-center gap-2 bg-surface-container-lowest/80 text-center"><span className="material-symbols-outlined text-5xl text-primary">videocam</span><p className="text-on-surface">Camera is off</p></div>}
          <div className="absolute left-4 top-4 rounded-xl bg-surface-container-low/90 px-4 py-3"><strong className="text-secondary">{score ? `${score}% POSE CONFIDENCE` : 'WAITING FOR POSE'}</strong><p aria-live="polite" className="max-w-sm text-sm text-on-surface">{cue}</p></div>
          <div aria-atomic="true" role="status" className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-xl bg-surface-container-lowest/90 px-6 py-2 text-center"><strong className="text-4xl text-primary">{reps}</strong><span className="ml-2 text-on-surface-variant">reps • Set {setNumber}</span></div>
          {cameraError && <p role="alert" className="absolute bottom-4 left-4 right-4 rounded bg-error-container p-2 text-sm text-on-error-container">{cameraError}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-container-low p-4">
          <button type="button" onClick={() => cameraActive ? stopCamera() : void startCamera()} className="rounded-lg bg-primary-container px-4 py-2 font-semibold text-on-primary-container">{cameraActive ? 'Stop camera' : 'Start camera'}</button>
          <button type="button" disabled={!cameraActive} onClick={() => setPaused(value => !value)} className="rounded-lg bg-surface-container-high px-4 py-2 text-on-surface disabled:opacity-40">{paused ? 'Resume tracking' : 'Pause tracking'}</button>
          <button type="button" onClick={() => setVoiceActive(value => !value)} disabled={!voiceSupported} title={!voiceSupported ? 'Speech synthesis is not available in this browser' : 'Speak technique cues through your speakers'} aria-pressed={voiceActive} className="rounded-lg bg-surface-container-high px-4 py-2 text-on-surface disabled:opacity-40">Voice cues: {voiceActive ? 'On' : 'Off'}</button>
          <button type="button" onClick={() => { engineRef.current?.reset(); setReps(0); setScore(0); setJointAngle(null); setCue('Counter reset — begin when ready'); cueRef.current = null }} className="rounded-lg bg-surface-container-high px-4 py-2 text-on-surface">Reset reps</button>
          <button type="button" onClick={() => void endSession()} className="ml-auto rounded-lg bg-error-container px-4 py-2 text-on-error-container">End session</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Metric label="Tracked joint" value={jointAngle === null ? '—' : `${jointAngle}°`} />
          <Metric label="Target range" value={definition.key === 'bicep_curl' ? `< ${definition.downAngle}° curl` : `< ${definition.downAngle}° depth`} />
          <Metric label="Tracking status" value={cameraActive ? (paused ? 'Paused' : tracking ? `Live · ${side ?? '—'} side` : 'Live · body not visible') : 'Camera off'} />
        </div>
        <p className="rounded-lg border border-outline-variant/30 p-3 text-sm text-on-surface-variant">Form feedback is an exercise aid, not a medical assessment. Stop if you experience pain or feel unwell.</p>
      </section>

      <aside className="flex flex-col gap-4">
        <section className="rounded-xl bg-surface-container-low p-5"><div className="flex items-center justify-between"><h2 className="font-semibold text-on-surface">Session set</h2><span className="text-sm text-primary">{currentEntry.name}</span></div><p className="mt-2 text-sm text-on-surface-variant">{reps} reps recorded in current set · {equipmentLabel}</p>
          <button type="button" disabled={saveSet.isPending || saved || sessionEnded} onClick={completeSet} className="mt-4 w-full rounded-lg bg-primary-container px-4 py-3 font-bold text-on-primary-container disabled:cursor-not-allowed disabled:opacity-40">{saveSet.isPending ? 'Saving…' : saved ? `Set ${setNumber - 1} saved` : sessionEnded ? 'Session ended' : `Save Set ${setNumber}`}</button>
          {saveWarning && <div role="alert" className="mt-3 flex items-start justify-between gap-3 rounded-lg bg-tertiary-container/40 p-3 text-sm text-on-surface"><span>⚠️ {saveWarning}</span><button type="button" aria-label="Dismiss warning" onClick={() => setSaveWarning('')} className="shrink-0 font-bold text-on-surface-variant">✕</button></div>}
          {saveSet.isError && <div role="alert" className="mt-3 rounded-lg bg-error-container p-3 text-sm text-on-error-container"><p>Could not save the set: {saveSet.error instanceof Error ? saveSet.error.message : 'request failed'}.</p><button type="button" onClick={() => { if (saveSet.variables) saveSet.mutate(saveSet.variables) }} className="mt-2 rounded-lg bg-on-error-container/20 px-3 py-1 font-semibold">Retry save</button></div>}
          {saved && <div className="mt-3"><p aria-live="polite" className="text-center text-sm text-primary">✓ Set saved — reps, score, and feedback are in your pose history.</p><button type="button" onClick={() => { setSaved(false); setCue('Begin when ready'); cueRef.current = null }} className="mt-2 w-full rounded-lg bg-surface-container-high px-4 py-2 text-on-surface">Begin Set {setNumber}</button></div>}
          {rest > 0 && <p aria-live="polite" className="mt-3 text-center text-primary">Rest: {String(Math.floor(rest / 60)).padStart(2, '0')}:{String(rest % 60).padStart(2, '0')} <button type="button" onClick={() => setRest(value => value + 15)} className="ml-2 text-sm underline">+15s</button></p>}
        </section>
        <section className="rounded-xl bg-surface-container-low p-5"><h2 className="font-semibold text-on-surface">Recent pose sets</h2>{history.length ? <ul className="mt-3 divide-y divide-outline-variant/30">{history.slice(0, 6).map((item: { session_exercise_id: string; exercise_name: string; set_number: number; pose_score: number; recorded_at: string }) => <li key={`${item.session_exercise_id}-${item.set_number}`} className="flex justify-between gap-3 py-3 text-sm"><span className="text-on-surface">{item.exercise_name} · Set {item.set_number}<small className="block text-on-surface-variant">{item.recorded_at ? new Date(item.recorded_at).toLocaleDateString() : ''}</small></span><strong className="text-secondary">{Math.round(item.pose_score)}%</strong></li>)}</ul> : <p className="mt-3 text-sm text-on-surface-variant">Saved sets will appear here.</p>}</section>
        <section className="rounded-xl bg-surface-container-low p-5"><h2 className="font-semibold text-on-surface">Tracking tips</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-surface-variant"><li>Place the camera far enough away to show your full body.</li><li>Use a well-lit space and keep the camera steady.</li><li>Camera angle: {definition.cameraAngle}.</li></ul></section>
      </aside>
    </div>
  </div>
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-surface-container p-4"><p className="text-xs uppercase text-on-surface-variant">{label}</p><p className="mt-1 font-semibold text-on-surface">{value}</p></div>
}
