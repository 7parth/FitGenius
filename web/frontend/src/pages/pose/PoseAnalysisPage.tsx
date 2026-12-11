import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type UseMutationResult, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { POSE_CONNECTIONS, Pose, type Results } from '@mediapipe/pose'
import { Activity } from 'lucide-react'
import { api } from '@/lib/api'
import { useAccessibilityStore } from '@/store/accessibilityStore'
import { usePoseVoice } from '@/hooks/usePoseVoice'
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
import {
  PoseCameraStage,
  type PoseCatalogEntry,
} from '@/components/pose/PoseCameraStage'
import { PoseControlsBar } from '@/components/pose/PoseControlsBar'
import { PoseAnalyticsRow } from '@/components/pose/PoseAnalyticsRow'
import {
  PoseRightSidebar,
  type GamificationSummary,
  type PoseHistoryItem,
} from '@/components/pose/PoseRightSidebar'
import { PoseDebugDrawer } from '@/components/pose/PoseDebugDrawer'

const FALLBACK_EXERCISES: PoseCatalogEntry[] = [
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
  const {
    speak,
    cancelSpeech,
    activate: activateVoice,
    isSupported: voiceSupported,
    error: voiceError,
  } = usePoseVoice()
  const reducedMotion = useAccessibilityStore(
    (state) => state.profile?.reduced_motion ?? false,
  )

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
  const [repHistory, setRepHistory] = useState<RepResult[]>([])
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
  useEffect(() => {
    checkMyFormRef.current = checkMyForm
  }, [checkMyForm])
  const frameBufferRef = useRef<string[]>([])
  const prevPhaseRef = useRef<string>('rest')
  const prevAngleRef = useRef<number | null>(null)

  const exerciseQuery = useQuery({
    queryKey: ['pose-exercises'],
    queryFn: () =>
      api
        .get('/exercises', { params: { supports_pose: true, page_size: 100 } })
        .then((r) => r.data.items as PoseExerciseRow[]),
  })

  const catalog: PoseCatalogEntry[] = useMemo(() => {
    if (exerciseQuery.data) {
      const mapped: PoseCatalogEntry[] = []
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
    catalog.find((entry) => entry.key === exerciseKey) ??
    catalog[0] ??
    FALLBACK_EXERCISES[0]
  const definition = EXERCISE_DEFINITIONS[currentEntry.key]

  const { data: historyData = [] } = useQuery<PoseHistoryItem[]>({
    queryKey: ['pose-history'],
    queryFn: () =>
      api
        .get('/pose/sessions/history')
        .then((response) => (Array.isArray(response.data) ? response.data : []))
        .catch(() => []),
  })

  const { data: gamification = null } = useQuery<GamificationSummary | null>({
    queryKey: ['gamification-summary'],
    queryFn: () =>
      api
        .get('/gamification/summary')
        .then((response) => response.data ?? null)
        .catch(() => null),
  })

  const history = Array.isArray(historyData) ? historyData : []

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
    setRepHistory([])
    setSetSummary(EMPTY_SUMMARY)
    setCompletedSetSummary(null)
    setDebugInfo(snap.debug)
    cueRef.current = null
    lastSpokenTextRef.current = ''
    lastSpokenAtRef.current = 0
    lastSpokenPriorityRef.current = null
  }, [exerciseKey, cameraActive])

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
    const dataUrl = offscreen.toDataURL('image/jpeg', 0.7)
    return dataUrl.split(',')[1] ?? ''
  }, [])

  const analyze = useCallback((results: Results) => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    const points = results.poseLandmarks
    if (!canvas || !context) return

    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (
      canvas.width !== width * devicePixelRatio ||
      canvas.height !== height * devicePixelRatio
    ) {
      canvas.width = width * devicePixelRatio
      canvas.height = height * devicePixelRatio
    }
    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
    context.clearRect(0, 0, width, height)

    if (points?.length) {
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.strokeStyle = '#D97757'
      context.lineWidth = 3
      context.shadowColor = 'rgba(217, 119, 87, 0.55)'
      context.shadowBlur = 8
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

      context.shadowBlur = 6
      context.shadowColor = 'rgba(217, 119, 87, 0.65)'
      points.forEach((point) => {
        if ((point.visibility ?? 0) < SKELETON_VISIBILITY_CUTOFF) return
        const x = (1 - point.x) * width
        const y = point.y * height
        context.beginPath()
        context.arc(x, y, 4.5, 0, Math.PI * 2)
        context.fillStyle = '#FAF9F5'
        context.fill()
        context.lineWidth = 1.5
        context.strokeStyle = '#D97757'
        context.stroke()
      })
      context.shadowBlur = 0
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
    setRepHistory(output.repHistory)
    setSetSummary(output.setSummary)
    setDebugInfo(output.debug)

    if (checkMyFormRef.current && output.tracking) {
      const phase = output.debug.phase
      const angle = output.angle

      if (prevPhaseRef.current === 'rest' && phase === 'target') {
        const frame = captureFrame()
        if (frame && frameBufferRef.current.length < 3) {
          frameBufferRef.current = [...frameBufferRef.current, frame]
        }
      }

      if (phase === 'target' && angle !== null && prevAngleRef.current !== null) {
        if (angle > prevAngleRef.current && frameBufferRef.current.length < 3) {
          const frame = captureFrame()
          if (frame) {
            frameBufferRef.current = [...frameBufferRef.current, frame]
          }
        }
      }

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
  }, [captureFrame])

  const reviewLastPayloadRef = useRef<SetReviewPayload | null>(null)

  const reviewMutation = useMutation<SetReviewResponse, Error, SetReviewPayload>({
    mutationFn: async (payload) => {
      const response = await api.post<SetReviewResponse>('/pose/review/set', payload)
      return response.data
    },
  })

  const buildSetReviewPayload = (frames: string[] = []): SetReviewPayload | null => {
    const snapshot = engineRef.current?.snapshot()
    if (!snapshot || snapshot.repCount === 0) return null
    const config = EXERCISE_CONFIG[exerciseKey]
    return {
      exercise_key: exerciseKey,
      camera_angle: config?.cameraAngle ?? '',
      total_reps: snapshot.setSummary.totalReps,
      good_reps: snapshot.setSummary.goodReps,
      reps: snapshot.repHistory.map((r) => ({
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

  const saveSet = useMutation<Record<string, unknown>, Error, SaveSetPayload>({
    mutationFn: async (payload) => {
      const response = await api.post('/pose/sessions/record', payload)
      sessionExerciseRef.current = response.data.session_exercise_id
      sessionIdRef.current = response.data.session_id
      return response.data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['pose-history'] })
      void queryClient.invalidateQueries({ queryKey: ['workout-history'] })
      const finalSummary = engineRef.current?.snapshot().setSummary ?? setSummary
      setCompletedSetSummary(finalSummary)
      const frames = [...frameBufferRef.current]
      const reviewPayload = buildSetReviewPayload(frames)
      setSetNumber((value) => value + 1)
      engineRef.current?.reset()
      setReps(0)
      setScore(0)
      setJointAngle(null)
      setLastRepResult(null)
      setRepHistory([])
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
        locateFile: (file) =>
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
      streamRef.current?.getTracks().forEach((track) => track.stop())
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
    streamRef.current?.getTracks().forEach((track) => track.stop())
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
    const timer = window.setInterval(() => setRest((value) => Math.max(0, value - 1)), 1000)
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
      streamRef.current?.getTracks().forEach((track) => track.stop())
      void poseRef.current?.close()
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
      await api
        .post(`/workouts/sessions/${sessionIdRef.current}/complete`)
        .catch(() => undefined)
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
    setDebugInfo((prev) =>
      prev ? { ...prev, calibratedThresholds: updated } : engine.snapshot().debug,
    )
    setCue(
      `Calibrated ROM: count ≤ ${updated.countDownAngle}°, good ≤ ${updated.goodDownAngle}°, top ≥ ${updated.upAngle}°`,
    )
  }

  const handleResetReps = () => {
    engineRef.current?.reset()
    const snap = engineRef.current?.snapshot()
    setReps(0)
    setScore(0)
    setJointAngle(null)
    setLastRepResult(null)
    setRepHistory([])
    setSetSummary(EMPTY_SUMMARY)
    setFormStatus('CANT_CHECK')
    setCantCheckReason(cameraActive ? 'Waiting for pose' : 'Camera is off')
    setDebugInfo(snap?.debug ?? null)
    setCue('Counter reset — begin when ready')
    cueRef.current = null
    frameBufferRef.current = []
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

  const summaryToShow = setSummary.totalReps > 0 ? setSummary : completedSetSummary
  const saveErrorMessage = saveSet.isError
    ? saveSet.error instanceof Error
      ? saveSet.error.message
      : 'request failed'
    : null

  return (
    <div className="flex flex-col gap-5 pb-10">
      {/* Page Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E8E6DC] pb-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <span className="w-11 h-11 rounded-[6px] bg-[#E3DACC] border border-[#C7C7C0] text-[#9E472A] flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#141413] leading-tight">
              Pose Tracker
            </h1>
            <p className="text-sm text-[#464742] mt-0.5">
              Track your form in real-time, count reps automatically, and improve your technique.
            </p>
          </div>
        </div>

        {/* Live Tracking Status Badge (rendered only while camera/tracking is active) */}
        <div className="flex flex-wrap items-center gap-2">
          {cameraActive && (
            <span className="inline-flex items-center gap-2 rounded-[4px] border border-[#2D6A4F]/30 bg-[#E8F2EC] px-3.5 py-1.5 font-mono text-xs font-medium text-[#2D6A4F]">
              <span
                className={`h-2 w-2 rounded-full ${
                  paused
                    ? 'bg-[#F59E0B]'
                    : tracking
                    ? 'bg-[#10B981] animate-pulse'
                    : 'bg-[#1D3557]'
                }`}
                aria-hidden="true"
              />
              <span>
                {paused
                  ? 'Tracking Paused'
                  : tracking
                  ? 'Tracking Live'
                  : 'Camera Ready'}
              </span>
            </span>
          )}
        </div>
      </header>

      {/* Main Responsive Workspace Grid (~68% Main / ~32% Right Sidebar) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] 2xl:grid-cols-[minmax(0,1fr)_350px] gap-5 items-start">
        {/* Left Main Workspace */}
        <section aria-label="Live pose tracking workspace" className="flex flex-col gap-4 min-w-0">
          <PoseCameraStage
            videoRef={videoRef}
            canvasRef={canvasRef}
            cameraActive={cameraActive}
            cameraError={cameraError}
            paused={paused}
            tracking={tracking}
            effectiveStatus={effectiveStatus}
            effectiveDetail={effectiveDetail}
            lastRepResult={lastRepResult}
            reps={reps}
            setNumber={setNumber}
            score={score}
            jointAngle={jointAngle}
            side={side}
            catalog={catalog}
            currentEntry={currentEntry}
            cameraAngleText={definition.cameraAngle}
            equipmentLabel={equipmentLabel}
            exercisesLoading={exerciseQuery.isLoading}
            exercisesError={exerciseQuery.isError}
            checkMyForm={checkMyForm}
            savePending={saveSet.isPending}
            saved={saved}
            sessionEnded={sessionEnded}
            saveWarning={saveWarning}
            saveError={saveErrorMessage}
            restSeconds={rest}
            onRetryCatalog={() => void exerciseQuery.refetch()}
            onSelectExercise={changeExercise}
            onStartCamera={() => void startCamera()}
            onToggleCheckMyForm={setCheckMyForm}
            onSaveSet={completeSet}
            onDismissWarning={() => setSaveWarning('')}
            onRetrySave={() => {
              if (saveSet.variables) saveSet.mutate(saveSet.variables)
            }}
            onBeginNextSet={() => {
              setSaved(false)
              setCompletedSetSummary(null)
              setCue('Begin when ready')
              cueRef.current = null
            }}
            onAddRestSeconds={() => setRest((value) => value + 15)}
            reviewSlot={
              <ReviewCard
                mutation={reviewMutation}
                onRetry={() => {
                  if (reviewLastPayloadRef.current) {
                    reviewMutation.mutate(reviewLastPayloadRef.current)
                  }
                }}
              />
            }
          />

          <PoseControlsBar
            cameraActive={cameraActive}
            paused={paused}
            voiceActive={voiceActive}
            voiceSupported={voiceSupported}
            canCalibrate={Boolean(debugInfo && debugInfo.sessionMinAngle !== null)}
            hasDebugInfo={Boolean(debugInfo)}
            showDebug={showDebug}
            onToggleCamera={() => (cameraActive ? stopCamera() : void startCamera())}
            onTogglePause={() => setPaused((value) => !value)}
            onToggleVoice={() => {
              const next = !voiceActive
              if (next) activateVoice()
              else cancelSpeech()
              setVoiceActive(next)
            }}
            onCalibrate={handleCalibrate}
            onResetReps={handleResetReps}
            onToggleDebug={() => setShowDebug((v) => !v)}
            onEndSession={() => void endSession()}
          />

          {voiceActive && voiceError && (
            <p role="alert" className="text-xs text-[#78350F]">
              {voiceError}
            </p>
          )}

          <PoseAnalyticsRow
            exerciseKey={currentEntry.key}
            jointAngle={jointAngle}
            side={side}
            cameraActive={cameraActive}
            paused={paused}
            tracking={tracking}
            cantCheckReason={cantCheckReason}
            calibrated={activeCalibrated}
            repHistory={repHistory}
            setNumber={setNumber}
            score={score}
            summaryToShow={summaryToShow}
            setCompletedOrEnded={saved || sessionEnded}
          />

          <PoseDebugDrawer open={showDebug} debugInfo={debugInfo} side={side} />

          <p className="rounded-[6px] border border-[#E8E6DC] bg-[#F0EEE6] px-4 py-3 text-xs text-[#5E5F5C]">
            Camera frames are processed in your browser. If you opt in to Check My Form, up to 3
            frames per set are analyzed via AI and not stored. Form feedback is an exercise aid, not
            a medical assessment.
          </p>
        </section>

        {/* Right Session & Performance Sidebar */}
        <PoseRightSidebar
          score={score}
          cameraActive={cameraActive}
          effectiveStatus={effectiveStatus}
          effectiveDetail={effectiveDetail}
          reps={reps}
          setNumber={setNumber}
          setSummary={setSummary}
          gamification={gamification}
          history={history}
          cameraAngleText={definition.cameraAngle}
        />
      </div>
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
      <div className="flex items-center gap-2 rounded-[4px] border border-[#E8E6DC] bg-[#F0EEE6] p-3 text-xs text-[#5E5F5C]">
        <svg
          className="animate-spin h-4 w-4 shrink-0 text-[#9E472A]"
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
        className="rounded-[4px] border border-[#BA1A1A]/35 bg-[#FFDAD6] p-3 text-xs text-[#93000A]"
      >
        <p>
          Could not get coach review.{' '}
          {mutation.error instanceof Error ? mutation.error.message : 'Request failed.'}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-[2px] bg-[#BA1A1A] px-2.5 py-1 font-medium text-[#FFFFFF]"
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
      ? 'bg-[#E8F2EC] text-[#2D6A4F]'
      : confidence === 'medium'
      ? 'bg-[#FEF3C7] text-[#78350F]'
      : 'bg-[#F0EEE6] text-[#5E5F5C]'

  return (
    <div className="rounded-[4px] border border-[#E8E6DC] bg-[#F0EEE6] p-3.5 text-xs space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-[#141413]">Coach review</span>
        <span
          className={`rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-medium capitalize ${confidenceBadgeClass}`}
        >
          {confidence} confidence
        </span>
      </div>
      <div className="space-y-2">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#5E5F5C]">Summary</p>
          <p className="mt-0.5 text-[#1C1B1B]">{summary}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#5E5F5C]">What went well</p>
          <p className="mt-0.5 text-[#1C1B1B]">{what_went_well}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#5E5F5C]">Top fix</p>
          <p className="mt-0.5 text-[#1C1B1B]">{top_fix}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#5E5F5C]">Next set goal</p>
          <p className="mt-0.5 text-[#1C1B1B]">{next_set_goal}</p>
        </div>
      </div>
    </div>
  )
}
