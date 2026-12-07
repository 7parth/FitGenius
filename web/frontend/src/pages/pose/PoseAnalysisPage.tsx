import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type UseMutationResult, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { POSE_CONNECTIONS, Pose, type Results } from '@mediapipe/pose'
import {
  AlertTriangle,
  Bug,
  Camera,
  CheckCircle2,
  HelpCircle,
  SlidersHorizontal,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useAccessibilityStore } from '@/store/accessibilityStore'
import { useVoice } from '@/hooks/useVoice'
import {
  EXERCISE_CONFIG,
  EXERCISE_DEFINITIONS,
  RepEngine,
  type FormStatus,
  type PoseDebugInfo,
  type PoseModelKey,
  type RepResult,
  type SetSummary,
  type TechniqueCue,
} from '@/lib/pose'

const FALLBACK_EXERCISES: CatalogEntry[] = [
  { key: 'squat', name: 'Squat', equipment: [], fromApi: false },
  { key: 'push_up', name: 'Push-Up', equipment: ['bodyweight'], fromApi: false },
  { key: 'bicep_curl', name: 'Bicep Curl', equipment: ['dumbbells'], fromApi: false },
  { key: 'shoulder_press', name: 'Shoulder Press', equipment: ['dumbbells'], fromApi: false },
  { key: 'lunge', name: 'Lunge', equipment: [], fromApi: false },
]

type PoseExerciseRow = {
  id?: string
  name: string
  pose_model_key: string | null
  equipment_required?: string[]
}

type CatalogEntry = {
  key: PoseModelKey
  name: string
  equipment: string[]
  fromApi: boolean
}

type SaveSetPayload = {
  session_exercise_id: string | null
  exercise_key: PoseModelKey
  set_number: number
  reps_completed: number
  pose_score: number
  feedback: string
}

type RepSummaryPayload = {
  rep_number: number
  min_angle: number
  max_angle: number
  duration_ms?: number
  faults: string[]
  cant_check_reasons: string[]
  status: 'GOOD' | 'FIX' | 'CANT_CHECK'
}

type SetReviewPayload = {
  exercise_key: string
  camera_angle: string
  total_reps: number
  good_reps: number
  reps: RepSummaryPayload[]
  image_frames: string[]
  image_consent: boolean
}

type SetReviewResponse = {
  summary: string
  what_went_well: string
  top_fix: string
  next_set_goal: string
  confidence: 'high' | 'medium' | 'low'
  engine: string
}

const DEFAULT_CUE = 'Start camera and position yourself at the required angle'
const VISIBILITY_CUE_TEXT = 'Step back until your full body is visible'
const VOICE_COOLDOWN_MS = 5000
const NEUTRAL_CUE_PRIORITY = 4
const SKELETON_VISIBILITY_CUTOFF = 0.5
const IS_DEV = import.meta.env.DEV

const EMPTY_SUMMARY: SetSummary = {
  totalReps: 0,
  goodReps: 0,
  faultyReps: 0,
  cantCheckReps: 0,
  mostCommonFault: null,
  faultCounts: {},
}

function StatusBadge({
  status,
  detail,
}: {
  status: FormStatus
  detail: string
}) {
  if (status === 'GOOD') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-start gap-2.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2.5 text-emerald-200 backdrop-blur-sm"
      >
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">GOOD</span>
          </div>
          <p className="text-sm text-emerald-100">{detail}</p>
        </div>
      </div>
    )
  }

  if (status === 'FIX') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-start gap-2.5 rounded-xl border border-amber-400/60 bg-amber-500/20 px-3.5 py-2.5 text-amber-100 backdrop-blur-sm"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">FIX</span>
          </div>
          <p className="text-sm text-amber-50">{detail}</p>
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2.5 rounded-xl border border-outline-variant/60 bg-surface-container-high/90 px-3.5 py-2.5 text-on-surface-variant backdrop-blur-sm"
    >
      <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-on-surface-variant" aria-hidden="true" />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-on-surface">CAN&apos;T CHECK</span>
        </div>
        <p className="text-sm text-on-surface-variant">{detail}</p>
      </div>
    </div>
  )
}

function RepStatusIcon({ status }: { status: FormStatus }) {
  if (status === 'GOOD') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
  }
  if (status === 'FIX') {
    return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
  }
  return <HelpCircle className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
}

export default function PoseAnalysisPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const poseRef = useRef<Pose | null>(null)
  const frameRef = useRef<number | null>(null)
  const sessionExerciseRef = useRef<string | null>(null)
  const sessionIdRef = useRef<string | null>(null)
  const engineRef = useRef<RepEngine | null>(null)
  const cueRef = useRef<TechniqueCue | null>(null)
  const lastSpokenTextRef = useRef('')
  const lastSpokenAtRef = useRef(0)
  const lastSpokenPriorityRef = useRef<number | null>(null)
  const queryClient = useQueryClient()
  const { speak, cancelSpeech, isSupported: voiceSupported } = useVoice()
  const reducedMotion = useAccessibilityStore(state => state.profile?.reduced_motion ?? false)

  const [exerciseKey, setExerciseKey] = useState<PoseModelKey>('squat')
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [paused, setPaused] = useState(false)
  const [voiceActive, setVoiceActive] = useState(false)
  const [reps, setReps] = useState(0)
  const [setNumber, setSetNumber] = useState(1)
  const [score, setScore] = useState(0)
  const [formStatus, setFormStatus] = useState<FormStatus>('CANT_CHECK')
  const [cantCheckReason, setCantCheckReason] = useState<string | null>('Camera is off')
  const [jointAngle, setJointAngle] = useState<number | null>(null)
  const [side, setSide] = useState<'left' | 'right' | null>(null)
  const [tracking, setTracking] = useState(false)
  const [cue, setCue] = useState(DEFAULT_CUE)
  const [lastRepResult, setLastRepResult] = useState<RepResult | null>(null)
  const [setSummary, setSetSummary] = useState<SetSummary>(EMPTY_SUMMARY)
  const [completedSetSummary, setCompletedSetSummary] = useState<SetSummary | null>(null)
  const [debugInfo, setDebugInfo] = useState<PoseDebugInfo | null>(null)
  const [showDebug, setShowDebug] = useState(IS_DEV)
  const [rest, setRest] = useState(0)
  const [saved, setSaved] = useState(false)
  const [sessionEnded, setSessionEnded] = useState(false)
  const [saveWarning, setSaveWarning] = useState('')
  const [checkMyForm, setCheckMyForm] = useState(false)
  const checkMyFormRef = useRef(false)
  useEffect(() => { checkMyFormRef.current = checkMyForm }, [checkMyForm])
  const frameBufferRef = useRef<string[]>([])
  const prevPhaseRef = useRef<string>('rest')
  const prevAngleRef = useRef<number | null>(null)

  const exerciseQuery = useQuery({
    queryKey: ['pose-exercises'],
    queryFn: () =>
      api
        .get('/exercises', { params: { supports_pose: true, page_size: 100 } })
        .then(r => r.data.items as PoseExerciseRow[]),
  })

  const catalog: CatalogEntry[] = useMemo(() => {
    if (exerciseQuery.data) {
      const mapped: CatalogEntry[] = []
      for (const row of exerciseQuery.data) {
        const key = row.pose_model_key as PoseModelKey | null
        if (!key || !EXERCISE_DEFINITIONS[key]) {
          continue
        }
        mapped.push({
          key,
          name: row.name,
          equipment: row.equipment_required ?? [],
          fromApi: true,
        })
      }
      if (mapped.length > 0) return mapped
    }
    return FALLBACK_EXERCISES
  }, [exerciseQuery.data])

  const currentEntry =
    catalog.find(entry => entry.key === exerciseKey) ?? catalog[0] ?? FALLBACK_EXERCISES[0]
  const definition = EXERCISE_DEFINITIONS[currentEntry.key]

  const { data: history = [] } = useQuery({
    queryKey: ['pose-history'],
    queryFn: () =>
      api
        .get('/pose/sessions/history')
        .then(response => response.data)
        .catch(() => []),
  })

  useEffect(() => {
    const engine = new RepEngine(EXERCISE_CONFIG[exerciseKey])
    engineRef.current = engine
    const snap = engine.snapshot()
    setReps(0)
    setScore(0)
    setFormStatus('CANT_CHECK')
    setCantCheckReason(cameraActive ? 'Waiting for pose' : 'Camera is off')
    setJointAngle(null)
    setSide(null)
    setTracking(false)
    setCue(DEFAULT_CUE)
    setLastRepResult(null)
    setSetSummary(EMPTY_SUMMARY)
    setCompletedSetSummary(null)
    setDebugInfo(snap.debug)
    cueRef.current = null
    lastSpokenTextRef.current = ''
    lastSpokenAtRef.current = 0
    lastSpokenPriorityRef.current = null
  }, [exerciseKey, cameraActive])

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
        const a = points[from]
        const b = points[to]
        if (
          (a.visibility ?? 0) < SKELETON_VISIBILITY_CUTOFF ||
          (b.visibility ?? 0) < SKELETON_VISIBILITY_CUTOFF
        ) {
          return
        }
        context.beginPath()
        context.moveTo((1 - a.x) * width, a.y * height)
        context.lineTo((1 - b.x) * width, b.y * height)
        context.stroke()
      })
      context.shadowBlur = 0
      context.fillStyle = '#4edea3'
      points.forEach(point => {
        if ((point.visibility ?? 0) < SKELETON_VISIBILITY_CUTOFF) return
        context.beginPath()
        context.arc((1 - point.x) * width, point.y * height, 4, 0, Math.PI * 2)
        context.fill()
      })
    }

    const engine = engineRef.current
    if (!engine) return
    const video = videoRef.current
    const aspect =
      video && video.videoWidth > 0 && video.videoHeight > 0
        ? video.videoWidth / video.videoHeight
        : 16 / 9

    const output = engine.process({
      landmarks: points ?? [],
      aspect,
      timestampMs: performance.now(),
    })

    setReps(output.repCount)
    setScore(output.formScore)
    setFormStatus(output.formStatus)
    setCantCheckReason(output.cantCheckReason)
    setJointAngle(output.angle)
    setSide(output.side)
    setTracking(output.tracking)
    setLastRepResult(output.lastRepResult)
    setSetSummary(output.setSummary)
    setDebugInfo(output.debug)

    if (checkMyFormRef.current && output.tracking) {
      const phase = output.debug.phase
      const angle = output.angle

      // 1. Target phase entry (rest → target)
      if (prevPhaseRef.current === 'rest' && phase === 'target') {
        const frame = captureFrame()
        if (frame && frameBufferRef.current.length < 3) {
          frameBufferRef.current = [...frameBufferRef.current, frame]
        }
      }

      // 2. Deepest point (angle increases after min — previous angle < current angle, in target)
      if (phase === 'target' && angle !== null && prevAngleRef.current !== null) {
        if (angle > prevAngleRef.current && frameBufferRef.current.length < 3) {
          const frame = captureFrame()
          if (frame) {
            frameBufferRef.current = [...frameBufferRef.current, frame]
          }
        }
      }

      // 3. Rep completion (target/closing → rest)
      if (prevPhaseRef.current !== 'rest' && phase === 'rest') {
        const frame = captureFrame()
        if (frame && frameBufferRef.current.length < 3) {
          frameBufferRef.current = [...frameBufferRef.current, frame]
        }
      }

      prevPhaseRef.current = phase
      prevAngleRef.current = angle
    } else {
      prevPhaseRef.current = output.debug?.phase ?? 'rest'
      prevAngleRef.current = output.angle
    }

    if (output.tracking) {
      cueRef.current = output.cue
      if (output.formStatus === 'FIX' && output.cue) {
        setCue(output.cue.text)
      } else if (output.formStatus === 'CANT_CHECK' && output.cantCheckReason) {
        setCue(`Cannot check form: ${output.cantCheckReason}`)
      } else {
        setCue('Good form — keep going')
      }
    } else {
      const reason = output.cantCheckReason ?? VISIBILITY_CUE_TEXT
      cueRef.current = { id: 'visibility_lost', text: VISIBILITY_CUE_TEXT, priority: 1 }
      setCue(reason)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const reviewLastPayloadRef = useRef<SetReviewPayload | null>(null)

  const reviewMutation = useMutation<SetReviewResponse, Error, SetReviewPayload>({
    mutationFn: async payload => {
      const response = await api.post<SetReviewResponse>('/pose/review/set', payload)
      return response.data
    },
  })

  const saveSet = useMutation<Record<string, unknown>, Error, SaveSetPayload>({
    mutationFn: async payload => {
      const response = await api.post('/pose/sessions/record', payload)
      sessionExerciseRef.current = response.data.session_exercise_id
      sessionIdRef.current = response.data.session_id
      return response.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['pose-history'] })
      const finalSummary = engineRef.current?.snapshot().setSummary ?? setSummary
      setCompletedSetSummary(finalSummary)
      const frames = [...frameBufferRef.current]
      const reviewPayload = buildSetReviewPayload(frames)
      setSetNumber(value => value + 1)
      engineRef.current?.reset()
      setReps(0)
      setScore(0)
      setJointAngle(null)
      setLastRepResult(null)
      setSetSummary(EMPTY_SUMMARY)
      setFormStatus('CANT_CHECK')
      setCantCheckReason(cameraActive ? 'Waiting for next set' : 'Camera is off')
      setCue('Set saved — begin the next set when ready')
      cueRef.current = null
      setSaved(true)
      setRest(90)
      if (reviewPayload) {
        reviewLastPayloadRef.current = reviewPayload
        reviewMutation.mutate(reviewPayload)
        frameBufferRef.current = []
      }
    },
  })

  const buildSavePayload = (): SaveSetPayload | null => {
    const snapshot = engineRef.current?.snapshot()
    if (!snapshot || snapshot.repCount === 0) return null
    const summaryText = snapshot.setSummary.mostCommonFault
      ? `${snapshot.setSummary.goodReps}/${snapshot.setSummary.totalReps} good reps — top fix: ${snapshot.setSummary.mostCommonFault.text}`
      : `${snapshot.setSummary.goodReps}/${snapshot.setSummary.totalReps} good reps`
    return {
      session_exercise_id: sessionExerciseRef.current,
      exercise_key: exerciseKey,
      set_number: setNumber,
      reps_completed: snapshot.repCount,
      pose_score: snapshot.formScore,
      feedback: summaryText,
    }
  }

  const captureFrame = useCallback((): string => {
    const video = videoRef.current
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return ''
    const MAX_W = 480
    const MAX_H = 360
    const scale = Math.min(MAX_W / video.videoWidth, MAX_H / video.videoHeight, 1)
    const w = Math.round(video.videoWidth * scale)
    const h = Math.round(video.videoHeight * scale)
    const offscreen = document.createElement('canvas')
    offscreen.width = w
    offscreen.height = h
    const ctx = offscreen.getContext('2d')
    if (!ctx) return ''
    // The live video is mirrored with CSS (-scale-x-100); capture the real
    // (unmirrored) frame so landmark coordinates match the pixels.
    ctx.drawImage(video, 0, 0, w, h)
    // Strip the "data:image/jpeg;base64," prefix — the backend expects raw base64.
    const dataUrl = offscreen.toDataURL('image/jpeg', 0.7)
    return dataUrl.split(',')[1] ?? ''
  }, [])

  const buildSetReviewPayload = (frames: string[] = []): SetReviewPayload | null => {
    const snapshot = engineRef.current?.snapshot()
    if (!snapshot || snapshot.repCount === 0) return null
    const config = EXERCISE_CONFIG[exerciseKey]
    return {
      exercise_key: exerciseKey,
      camera_angle: config?.cameraAngle ?? '',
      total_reps: snapshot.setSummary.totalReps,
      good_reps: snapshot.setSummary.goodReps,
      reps: snapshot.repHistory.map(r => ({
        rep_number: r.repNumber,
        min_angle: r.minAngle,
        max_angle: r.maxAngle,
        faults: r.faults,
        cant_check_reasons: r.cantCheckReason ? [r.cantCheckReason] : [],
        status: r.status,
      })),
      image_frames: frames,
      image_consent: frames.length > 0,
    }
  }

  const completeSet = () => {
    if (saveSet.isPending || saved || sessionEnded) return
    const payload = buildSavePayload()
    if (!payload) {
      setSaveWarning(
        'No reps were counted in this set. Nothing to save — reset the counter or complete at least one full rep first.',
      )
      return
    }
    setSaveWarning('')
    saveSet.mutate(payload)
  }

  const startCamera = async () => {
    setCameraError('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Camera access requires a secure connection (HTTPS or localhost) and a supported browser.',
        )
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' },
      })
      streamRef.current = stream
      if (!videoRef.current) throw new Error('Video preview is unavailable')
      videoRef.current.srcObject = stream
      await videoRef.current.play()
      const pose = new Pose({
        locateFile: file =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}`,
      })
      pose.setOptions({
        modelComplexity: 1,
        smoothLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })
      pose.onResults(analyze)
      await pose.initialize()
      poseRef.current = pose
      setCameraActive(true)
      setFormStatus('CANT_CHECK')
      setCantCheckReason('Waiting for pose')
    } catch (error) {
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
      setCameraError(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access in your browser settings.'
          : error instanceof DOMException && error.name === 'NotFoundError'
            ? 'No camera was found. Connect a camera and try again.'
            : error instanceof Error
              ? `Unable to start pose tracking: ${error.message}`
              : 'Unable to start pose tracking. Check camera access and your network connection.',
      )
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
    setTracking(false)
    setFormStatus('CANT_CHECK')
    setCantCheckReason('Camera is off')
  }, [])

  useEffect(() => {
    if (!cameraActive || paused || !poseRef.current || !videoRef.current) return
    let active = true
    const loop = async () => {
      if (!active || !poseRef.current || !videoRef.current) return
      if (videoRef.current.readyState >= 2) {
        await poseRef.current.send({ image: videoRef.current }).catch(() => undefined)
      }
      frameRef.current = requestAnimationFrame(loop)
    }
    frameRef.current = requestAnimationFrame(loop)
    return () => {
      active = false
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [cameraActive, paused])

  useEffect(() => {
    if (!rest || paused) return
    const timer = window.setInterval(() => setRest(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [rest, paused])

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

  useEffect(() => {
    if (!voiceActive || !cameraActive) cancelSpeech()
  }, [voiceActive, cameraActive, cancelSpeech])

  useEffect(() => {
    if (reviewMutation.data?.top_fix && voiceActive && !reducedMotion) {
      speak(reviewMutation.data.top_fix)
    }
  }, [reviewMutation.data, voiceActive, reducedMotion, speak])

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach(track => track.stop())
      void poseRef.current?.close()
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    },
    [],
  )

  const endSession = async () => {
    const liveSummary = engineRef.current?.snapshot().setSummary ?? setSummary
    if (liveSummary.totalReps > 0) {
      setCompletedSetSummary(liveSummary)
    }
    stopCamera()
    if (sessionIdRef.current) {
      await api.post(`/workouts/sessions/${sessionIdRef.current}/complete`).catch(() => undefined)
    }
    setSessionEnded(true)
  }

  const changeExercise = (key: PoseModelKey) => {
    setExerciseKey(key)
    setSetNumber(1)
    setSaved(false)
    setSessionEnded(false)
    setCompletedSetSummary(null)
    sessionExerciseRef.current = null
    sessionIdRef.current = null
    frameBufferRef.current = []
  }

  const handleCalibrate = () => {
    const engine = engineRef.current
    if (!engine) return
    const updated = engine.calibrate({ adaptBottom: true })
    setDebugInfo(prev =>
      prev ? { ...prev, calibratedThresholds: updated } : engine.snapshot().debug,
    )
    setCue(
      `Calibrated ROM: count ≤ ${updated.countDownAngle}°, good ≤ ${updated.goodDownAngle}°, top ≥ ${updated.upAngle}°`,
    )
  }

  const effectiveStatus: FormStatus =
    !cameraActive || paused
      ? 'CANT_CHECK'
      : !tracking
        ? 'CANT_CHECK'
        : formStatus

  const effectiveDetail = !cameraActive
    ? 'Camera is off — start camera to check form'
    : paused
      ? 'Tracking paused'
      : !tracking
        ? cantCheckReason ?? VISIBILITY_CUE_TEXT
        : effectiveStatus === 'FIX'
          ? cue
          : effectiveStatus === 'CANT_CHECK'
            ? cantCheckReason ?? 'Required body parts not visible'
            : 'Form looks good'

  const equipmentLabel = currentEntry.equipment.length
    ? currentEntry.equipment.join(', ').replace(/_/g, ' ')
    : 'No equipment'

  const activeCalibrated = debugInfo?.calibratedThresholds ?? {
    countDownAngle: definition.downAngle,
    goodDownAngle: definition.targetDepthDeg ?? definition.downAngle,
    upAngle: definition.upAngle,
    goodUpAngle: definition.targetUpDeg,
  }

  const summaryToShow =
    setSummary.totalReps > 0 ? setSummary : completedSetSummary

  return (
    <div className="flex flex-col gap-6 pb-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-primary font-label-sm uppercase tracking-widest">
            Computer vision studio
          </p>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface">Pose Tracker</h1>
          <p className="mt-1 text-on-surface-variant">
            Live form cues, automatic rep counting, and saved set scores. Camera frames are
            processed in your browser. If you enable Check My Form, up to 3 frames from one rep
            are sent to qwen/qwen3.8-27b via Groq for analysis.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <label className="text-sm text-on-surface-variant">
            Exercise
            <select
              aria-label="Select exercise"
              value={currentEntry.key}
              onChange={event => changeExercise(event.target.value as PoseModelKey)}
              disabled={exerciseQuery.isLoading}
              className="ml-3 rounded-lg bg-surface-container-high px-3 py-2 text-on-surface"
            >
              {exerciseQuery.isLoading ? (
                <option>Loading exercises…</option>
              ) : (
                catalog.map(entry => (
                  <option key={entry.key} value={entry.key}>
                    {entry.name}
                    {entry.equipment.length
                      ? ` (${entry.equipment.join(', ').replace(/_/g, ' ')})`
                      : ''}
                  </option>
                ))
              )}
            </select>
          </label>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-secondary/30 bg-secondary-container/70 px-3 py-1 text-xs font-semibold text-on-secondary-container"
            role="status"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Required camera angle: {definition.cameraAngle}</span>
          </span>
          {exerciseQuery.isError && (
            <p role="alert" className="flex items-center gap-2 text-sm text-on-error">
              Could not load the exercise catalog — showing the default set.
              <button
                type="button"
                onClick={() => void exerciseQuery.refetch()}
                className="rounded-lg bg-error-container px-3 py-1 font-semibold text-on-error-container"
              >
                Retry
              </button>
            </p>
          )}
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,1fr)]">
        <section className="flex flex-col gap-4">
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-lowest shadow-2xl">
            <video
              ref={videoRef}
              muted
              playsInline
              className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
            />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

            {!cameraActive && (
              <div className="absolute inset-0 grid place-content-center gap-3 bg-surface-container-lowest/85 p-6 text-center">
                <Camera className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-lg font-semibold text-on-surface">
                    Camera setup before starting
                  </p>
                  <p className="mt-1 text-sm font-medium text-secondary">
                    {definition.cameraAngle}
                  </p>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    Place your device steadily so your full body stays inside the frame.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="mx-auto rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:brightness-110 shadow-[0_0_18px_rgba(0,240,255,0.28)] transition-all"
                >
                  Start camera
                </button>
              </div>
            )}

            {/* Tri-state Form Status badge (always GOOD / FIX / CAN'T CHECK) */}
            <div className="absolute left-4 top-4 max-w-sm">
              <StatusBadge status={effectiveStatus} detail={effectiveDetail} />
            </div>

            {/* Per-rep result badge after each rep */}
            {lastRepResult && (
              <div
                aria-live="polite"
                className="absolute right-4 top-4 flex items-center gap-2 rounded-xl border border-outline-variant/40 bg-surface-container-low/95 px-3.5 py-2 text-xs shadow-lg backdrop-blur-sm"
              >
                <RepStatusIcon status={lastRepResult.status} />
                <div>
                  <span className="font-bold text-on-surface">
                    Rep #{lastRepResult.repNumber}:{' '}
                    {lastRepResult.status === 'CANT_CHECK' ? "CAN'T CHECK" : lastRepResult.status}
                  </span>
                  <span className="block text-on-surface-variant">
                    {lastRepResult.cue?.text ??
                      lastRepResult.cantCheckReason ??
                      `Clean depth (${lastRepResult.minAngle}°–${lastRepResult.maxAngle}°) · ${lastRepResult.score}%`}
                  </span>
                </div>
              </div>
            )}

            {/* Rep Counter */}
            <div
              aria-atomic="true"
              role="status"
              className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-xl bg-surface-container-lowest/90 px-6 py-2 text-center"
            >
              <strong className="text-4xl text-primary">{reps}</strong>
              <span className="ml-2 text-on-surface-variant">reps • Set {setNumber}</span>
            </div>

            {cameraError && (
              <p
                role="alert"
                className="absolute bottom-4 left-4 right-4 rounded bg-error-container p-2 text-sm text-on-error-container"
              >
                {cameraError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-outline-variant/25 bg-surface-container-low p-4">
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : void startCamera())}
              className="rounded-xl bg-primary px-4 py-2 font-semibold text-on-primary hover:brightness-110 transition-all"
            >
              {cameraActive ? 'Stop camera' : 'Start camera'}
            </button>
            <button
              type="button"
              disabled={!cameraActive}
              onClick={() => setPaused(value => !value)}
              className="rounded-lg bg-surface-container-high px-4 py-2 text-on-surface disabled:opacity-40"
            >
              {paused ? 'Resume tracking' : 'Pause tracking'}
            </button>
            <button
              type="button"
              onClick={() => setVoiceActive(value => !value)}
              disabled={!voiceSupported}
              title={
                !voiceSupported
                  ? 'Speech synthesis is not available in this browser'
                  : 'Speak technique cues through your speakers'
              }
              aria-pressed={voiceActive}
              className="rounded-lg bg-surface-container-high px-4 py-2 text-on-surface disabled:opacity-40"
            >
              Voice cues: {voiceActive ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              disabled={!debugInfo || debugInfo.sessionMinAngle === null}
              onClick={handleCalibrate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-surface-container-high px-4 py-2 text-on-surface disabled:opacity-40"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Calibrate ROM</span>
            </button>
            <button
              type="button"
              onClick={() => {
                engineRef.current?.reset()
                const snap = engineRef.current?.snapshot()
                setReps(0)
                setScore(0)
                setJointAngle(null)
                setLastRepResult(null)
                setSetSummary(EMPTY_SUMMARY)
                setFormStatus('CANT_CHECK')
                setCantCheckReason(cameraActive ? 'Waiting for pose' : 'Camera is off')
                setDebugInfo(snap?.debug ?? null)
                setCue('Counter reset — begin when ready')
                cueRef.current = null
                frameBufferRef.current = []
              }}
              className="rounded-lg bg-surface-container-high px-4 py-2 text-on-surface"
            >
              Reset reps
            </button>
            {IS_DEV && (
              <button
                type="button"
                onClick={() => setShowDebug(v => !v)}
                aria-pressed={showDebug}
                className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant/40 bg-surface-container px-3 py-2 text-xs text-on-surface-variant"
              >
                <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dev Debug: {showDebug ? 'On' : 'Off'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void endSession()}
              className="ml-auto rounded-lg bg-error-container px-4 py-2 text-on-error-container"
            >
              End session
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Metric
              label="Tracked joint"
              value={jointAngle === null ? '—' : `${jointAngle}°`}
            />
            <Metric
              label="Count / Good depth"
              value={
                definition.key === 'shoulder_press'
                  ? `Lockout ≥ ${activeCalibrated.upAngle}° / ${activeCalibrated.goodUpAngle ?? activeCalibrated.upAngle}°`
                  : `Count ≤ ${activeCalibrated.countDownAngle}° / Good ≤ ${activeCalibrated.goodDownAngle}°`
              }
            />
            <Metric
              label="Tracking status"
              value={
                cameraActive
                  ? paused
                    ? 'Paused'
                    : tracking
                      ? `Live · ${side ?? '—'} side`
                      : `Live · ${cantCheckReason ?? 'not visible'}`
                  : 'Camera off'
              }
            />
          </div>

          {/* Dev-only live telemetry & rejection overlay */}
          {IS_DEV && showDebug && debugInfo && (
            <section
              aria-label="Developer pose debug overlay"
              className="rounded-xl border border-primary/30 bg-surface-container-lowest p-4 font-mono text-xs text-on-surface"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-primary">
                  Dev Debug Overlay
                </span>
                <span className="text-on-surface-variant">
                  Vis cutoff: {debugInfo.visibilityCutoff} · Lost: {debugInfo.trackingLostMs}ms
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <div>
                  <span className="text-on-surface-variant">Angle (smooth / raw): </span>
                  <strong>
                    {debugInfo.smoothedAngle ?? '—'}° / {debugInfo.rawAngle ?? '—'}°
                  </strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">Rep min / max: </span>
                  <strong>
                    {debugInfo.minAngle ?? '—'}° / {debugInfo.maxAngle ?? '—'}°
                  </strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">Phase / side: </span>
                  <strong>
                    {debugInfo.phase} ({side ?? '—'})
                  </strong>
                </div>
                <div>
                  <span className="text-on-surface-variant">Session min / max: </span>
                  <strong>
                    {debugInfo.sessionMinAngle ?? '—'}° / {debugInfo.sessionMaxAngle ?? '—'}°
                  </strong>
                </div>
              </div>
              <div className="mt-2">
                <span className="text-on-surface-variant">Last rejection reason: </span>
                <strong className={debugInfo.rejectionReason ? 'text-amber-300' : 'text-emerald-300'}>
                  {debugInfo.rejectionReason ?? 'None'}
                </strong>
              </div>
              {Object.keys(debugInfo.landmarkVisibility).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(debugInfo.landmarkVisibility).map(([name, vis]) => (
                    <span
                      key={name}
                      className={`rounded px-2 py-0.5 ${
                        vis < debugInfo.visibilityCutoff
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {name}: {vis.toFixed(2)}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          <p className="rounded-lg border border-outline-variant/30 p-3 text-sm text-on-surface-variant">
            Form feedback is an exercise aid, not a medical assessment. Stop if you experience
            pain or feel unwell.
          </p>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-on-surface">Session set</h2>
              <span className="text-sm text-primary">{currentEntry.name}</span>
            </div>
            <p className="mt-2 text-sm text-on-surface-variant">
              {reps} reps recorded in current set · {equipmentLabel} · Form score: {score}%
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-on-surface-variant">
                <input
                  type="checkbox"
                  checked={checkMyForm}
                  onChange={e => setCheckMyForm(e.target.checked)}
                  className="h-4 w-4 rounded accent-primary"
                />
                <span>Check My Form (sends frames to AI)</span>
              </label>
              {checkMyForm && (
                <p className="rounded-lg border border-secondary/30 bg-secondary-container/20 p-2 text-xs text-on-surface-variant">
                  Enabled: up to 3 JPEG frames from one rep will be sent to{' '}
                  <strong>qwen/qwen3.8-27b via Groq</strong> for visual analysis. Frames are
                  not stored.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={saveSet.isPending || saved || sessionEnded}
              onClick={completeSet}
              className="mt-4 w-full rounded-xl bg-primary px-4 py-3 font-bold text-on-primary hover:brightness-110 transition-all disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saveSet.isPending
                ? 'Saving…'
                : saved
                  ? `Set ${setNumber - 1} saved`
                  : sessionEnded
                    ? 'Session ended'
                    : `Save Set ${setNumber}`}
            </button>
            {saveWarning && (
              <div
                role="alert"
                className="mt-3 flex items-start justify-between gap-3 rounded-lg bg-tertiary-container/40 p-3 text-sm text-on-surface"
              >
                <span className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>{saveWarning}</span>
                </span>
                <button
                  type="button"
                  aria-label="Dismiss warning"
                  onClick={() => setSaveWarning('')}
                  className="shrink-0 font-bold text-on-surface-variant"
                >
                  ✕
                </button>
              </div>
            )}
            {saveSet.isError && (
              <div
                role="alert"
                className="mt-3 rounded-lg bg-error-container p-3 text-sm text-on-error-container"
              >
                <p>
                  Could not save the set:{' '}
                  {saveSet.error instanceof Error ? saveSet.error.message : 'request failed'}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (saveSet.variables) saveSet.mutate(saveSet.variables)
                  }}
                  className="mt-2 rounded-lg bg-on-error-container/20 px-3 py-1 font-semibold"
                >
                  Retry save
                </button>
              </div>
            )}
            {saved && (
              <div className="mt-3">
                <p
                  aria-live="polite"
                  className="flex items-center justify-center gap-1.5 text-center text-sm text-primary"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Set saved — reps, score, and feedback are in your pose history.</span>
                </p>
                <ReviewCard
                  mutation={reviewMutation}
                  onRetry={() => {
                    if (reviewLastPayloadRef.current) {
                      reviewMutation.mutate(reviewLastPayloadRef.current)
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSaved(false)
                    setCompletedSetSummary(null)
                    setCue('Begin when ready')
                    cueRef.current = null
                  }}
                  className="mt-2 w-full rounded-lg bg-surface-container-high px-4 py-2 text-on-surface"
                >
                  Begin Set {setNumber}
                </button>
              </div>
            )}
            {rest > 0 && (
              <p aria-live="polite" className="mt-3 text-center text-primary">
                Rest: {String(Math.floor(rest / 60)).padStart(2, '0')}:
                {String(rest % 60).padStart(2, '0')}{' '}
                <button
                  type="button"
                  onClick={() => setRest(value => value + 15)}
                  className="ml-2 text-sm underline"
                >
                  +15s
                </button>
              </p>
            )}
          </section>

          {/* Per-set breakdown summary */}
          {summaryToShow && (
            <section
              aria-label="Set form summary"
              className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-5"
            >
              <h2 className="font-semibold text-on-surface">
                {saved || sessionEnded ? 'Completed set summary' : 'Current set summary'}
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  <span>
                    <strong className="block text-lg text-emerald-300">
                      {summaryToShow.goodReps}
                    </strong>
                    Good reps
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 p-3 text-amber-100">
                  <AlertTriangle className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span>
                    <strong className="block text-lg text-amber-300">
                      {summaryToShow.faultyReps}
                    </strong>
                    Faulty reps
                  </span>
                </div>
              </div>
              {summaryToShow.cantCheckReps > 0 && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{summaryToShow.cantCheckReps} rep(s) could not be fully checked</span>
                </p>
              )}
              <div className="mt-3 rounded-lg bg-surface-container p-3 text-sm">
                <span className="text-xs uppercase tracking-wide text-on-surface-variant">
                  Most common fault
                </span>
                <p className="mt-1 font-medium text-on-surface">
                  {summaryToShow.mostCommonFault
                    ? `${summaryToShow.mostCommonFault.text} (${summaryToShow.mostCommonFault.count}×)`
                    : 'None — clean set!'}
                </p>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5">
            <h2 className="font-semibold text-on-surface">Recent pose sets</h2>
            {history.length ? (
              <ul className="mt-3 divide-y divide-outline-variant/30">
                {history.slice(0, 6).map(
                  (item: {
                    session_exercise_id: string
                    exercise_name: string
                    set_number: number
                    pose_score: number
                    recorded_at: string
                  }) => (
                    <li
                      key={`${item.session_exercise_id}-${item.set_number}`}
                      className="flex justify-between gap-3 py-3 text-sm"
                    >
                      <span className="text-on-surface">
                        {item.exercise_name} · Set {item.set_number}
                        <small className="block text-on-surface-variant">
                          {item.recorded_at
                            ? new Date(item.recorded_at).toLocaleDateString()
                            : ''}
                        </small>
                      </span>
                      <strong className="text-secondary">{Math.round(item.pose_score)}%</strong>
                    </li>
                  ),
                )}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-on-surface-variant">
                Saved sets will appear here.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5">
            <h2 className="font-semibold text-on-surface">Tracking tips</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-surface-variant">
              <li>Place the camera far enough away to show your full body.</li>
              <li>Use a well-lit space and keep the camera steady.</li>
              <li>Required camera angle: {definition.cameraAngle}.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-4">
      <p className="text-xs uppercase text-on-surface-variant">{label}</p>
      <p className="mt-1 font-semibold text-on-surface tabular-nums">{value}</p>
    </div>
  )
}

function ReviewCard({
  mutation,
  onRetry,
}: {
  mutation: UseMutationResult<SetReviewResponse, Error, SetReviewPayload>
  onRetry: () => void
}) {
  if (mutation.isPending) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">
        <svg
          className="animate-spin h-4 w-4 shrink-0 text-primary"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
        <span>Getting coach review…</span>
      </div>
    )
  }

  if (mutation.isError) {
    return (
      <div
        role="alert"
        className="mt-3 rounded-xl bg-error-container p-4 text-sm text-on-error-container"
      >
        <p>
          Could not get coach review.{' '}
          {mutation.error instanceof Error ? mutation.error.message : 'Request failed.'}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-lg bg-on-error-container/20 px-3 py-1 font-semibold"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!mutation.data) return null

  const { summary, what_went_well, top_fix, next_set_goal, confidence } = mutation.data

  const confidenceBadgeClass =
    confidence === 'high'
      ? 'bg-emerald-500/20 text-emerald-200'
      : confidence === 'medium'
        ? 'bg-amber-500/20 text-amber-100'
        : 'bg-surface-container-variant text-on-surface-variant'

  return (
    <div className="mt-3 rounded-xl border border-outline-variant/30 bg-surface-container-low p-4 text-sm">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-semibold text-on-surface">Coach review</span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${confidenceBadgeClass}`}
        >
          {confidence} confidence
        </span>
      </div>
      <div className="flex flex-col gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-on-surface-variant">Summary</p>
          <p className="mt-0.5 text-on-surface">{summary}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-on-surface-variant">What went well</p>
          <p className="mt-0.5 text-on-surface">{what_went_well}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-on-surface-variant">Top fix</p>
          <p className="mt-0.5 text-on-surface">{top_fix}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-on-surface-variant">Next set goal</p>
          <p className="mt-0.5 text-on-surface">{next_set_goal}</p>
        </div>
      </div>
    </div>
  )
}
