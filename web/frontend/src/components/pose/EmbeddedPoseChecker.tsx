import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { POSE_CONNECTIONS, Pose, type Results } from '@mediapipe/pose'
import { AlertTriangle, Camera, CheckCircle2, HelpCircle } from 'lucide-react'
import { api } from '@/lib/api'
import { toast } from '@/components/ui/Toast'
import {
  EXERCISE_CONFIG,
  EXERCISE_DEFINITIONS,
  RepEngine,
  type FormStatus,
  type PoseModelKey,
} from '@/lib/pose'

const EXERCISES: { key: PoseModelKey; label: string }[] = [
  { key: 'squat', label: 'Squat' },
  { key: 'push_up', label: 'Push-Up' },
  { key: 'bicep_curl', label: 'Bicep Curl' },
  { key: 'shoulder_press', label: 'Shoulder Press' },
  { key: 'lunge', label: 'Lunge' },
]

export default function EmbeddedPoseChecker({
  initialExercise = 'squat',
  onExerciseChange,
  onClose,
}: {
  onExerciseChange?: (name: string) => void
  initialExercise?: PoseModelKey
  onClose: () => void
}) {
  const qc = useQueryClient()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const poseRef = useRef<Pose | null>(null)
  const frameRef = useRef<number | null>(null)
  const engineRef = useRef<RepEngine | null>(null)

  const [exerciseKey, setExerciseKey] = useState<PoseModelKey>(initialExercise)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [reps, setReps] = useState(0)
  const [score, setScore] = useState(0)
  const [jointAngle, setJointAngle] = useState<number | null>(null)
  const [formStatus, setFormStatus] = useState<FormStatus>('CANT_CHECK')
  const [detail, setDetail] = useState('Start camera to begin form tracking')

  const selectedLabel = EXERCISES.find((e) => e.key === exerciseKey)?.label ?? 'Exercise'
  const definition = EXERCISE_DEFINITIONS[exerciseKey]

  useEffect(() => {
    engineRef.current = new RepEngine(EXERCISE_CONFIG[exerciseKey])
    setReps(0)
    setScore(0)
    setJointAngle(null)
    setFormStatus('CANT_CHECK')
    setDetail(cameraActive ? 'Step into view for tracking' : 'Start camera to begin form tracking')
  }, [exerciseKey, cameraActive])

  const analyze = useCallback((results: Results) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    const points = results.poseLandmarks
    if (!canvas || !ctx) return

    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (canvas.width !== w * devicePixelRatio || canvas.height !== h * devicePixelRatio) {
      canvas.width = w * devicePixelRatio
      canvas.height = h * devicePixelRatio
    }
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
    ctx.clearRect(0, 0, w, h)

    if (points?.length) {
      ctx.strokeStyle = '#D97850'
      ctx.lineWidth = 2.5
      POSE_CONNECTIONS.forEach(([aIdx, bIdx]) => {
        const a = points[aIdx]
        const b = points[bIdx]
        if ((a?.visibility ?? 0) < 0.5 || (b?.visibility ?? 0) < 0.5) return
        ctx.beginPath()
        ctx.moveTo((1 - a.x) * w, a.y * h)
        ctx.lineTo((1 - b.x) * w, b.y * h)
        ctx.stroke()
      })
      ctx.fillStyle = '#F8F6F0'
      points.forEach((p) => {
        if ((p.visibility ?? 0) < 0.5) return
        ctx.beginPath()
        ctx.arc((1 - p.x) * w, p.y * h, 3.5, 0, Math.PI * 2)
        ctx.fill()
      })
    }

    const engine = engineRef.current
    if (!engine) return
    const v = videoRef.current
    const aspect = v && v.videoWidth > 0 && v.videoHeight > 0 ? v.videoWidth / v.videoHeight : 4 / 3

    const out = engine.process({
      landmarks: points ?? [],
      aspect,
      timestampMs: performance.now(),
    })

    setReps(out.repCount)
    setScore(out.formScore)
    setJointAngle(out.angle)
    setFormStatus(out.formStatus)
    if (out.formStatus === 'FIX' && out.cue) {
      setDetail(out.cue.text)
    } else if (out.formStatus === 'CANT_CHECK') {
      setDetail(out.cantCheckReason ?? 'Move slightly back so joints stay visible')
    } else {
      setDetail('Clean alignment & depth')
    }
  }, [])

  const stopCamera = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    void poseRef.current?.close()
    poseRef.current = null
    setCameraActive(false)
    setFormStatus('CANT_CHECK')
    setDetail('Camera stopped')
  }, [])

  const startCamera = async () => {
    setCameraError(null)
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not available in this browser.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 960, height: 720, facingMode: 'user' },
      })
      streamRef.current = stream
      if (!videoRef.current) throw new Error('Preview element unavailable')
      videoRef.current.srcObject = stream
      await videoRef.current.play()

      const pose = new Pose({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}`,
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
      setDetail('Position full body at required angle')
    } catch (err) {
      stopCamera()
      setCameraError(err instanceof Error ? err.message : 'Unable to access camera')
    }
  }

  useEffect(() => {
    if (!cameraActive || !poseRef.current || !videoRef.current) return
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
  }, [cameraActive])

  useEffect(() => () => stopCamera(), [stopCamera])

  const saveQuickSet = useMutation({
    mutationFn: () =>
      api.post('/pose/sessions/record', {
        exercise_key: exerciseKey,
        set_number: 1,
        reps_completed: reps,
        pose_score: score,
        feedback: `Dashboard quick check: ${detail}`,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['pose-history'] })
      void qc.invalidateQueries({ queryKey: ['workout-history'] })
      toast.success('Pose set saved to history.')
    },
    onError: () => toast.error('Could not save set — use full studio for detailed review.'),
  })

  const statusColors =
    formStatus === 'GOOD'
      ? 'bg-[#E7EFEA] text-[#2F5D4A] border-[#2F5D4A]/35'
      : formStatus === 'FIX'
      ? 'bg-[#F7ECD9] text-[#7A4F17] border-[#B7792B]/40'
      : 'bg-[#F1EEE6] text-[#68645F] border-[#DED9D0]'

  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          aria-label="Choose exercise for quick pose check"
          value={exerciseKey}
          onChange={(e) => {
            setExerciseKey(e.target.value as PoseModelKey)
            onExerciseChange?.(e.target.selectedOptions[0].text)
          }}
          className="rounded-[4px] bg-[#F8F6F0] border border-[#DED9D0] px-3 py-1.5 text-[12px] font-medium text-[#171717] focus:border-[#D97850] focus:outline-none"
        >
          {EXERCISES.map((ex) => (
            <option key={ex.key} value={ex.key}>
              {ex.label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          {reps > 0 && (
            <button
              type="button"
              disabled={saveQuickSet.isPending}
              onClick={() => saveQuickSet.mutate()}
              className="px-3 py-1.5 rounded-[2px] bg-[#E7EFEA] text-[#2F5D4A] border border-[#2F5D4A]/30 text-[11px] font-medium"
            >
              {saveQuickSet.isPending ? 'Saving…' : 'Save Set'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stopCamera()
              onClose()
            }}
            className="px-3 py-1.5 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] border border-[#DED9D0] text-[#171717] text-[11px] font-medium"
          >
            Back to Anatomy
          </button>
        </div>
      </div>

      {/* Live Camera Viewport */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[6px] bg-[#191919] border border-[#191919]">
        <video
          ref={videoRef}
          muted
          playsInline
          className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
        />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-3 bg-[#191919]/95">
            <Camera className="w-9 h-9 text-[#D97850]" aria-hidden="true" />
            <div>
              <p className="text-[13px] font-semibold text-[#F8F6F0]">Camera ready for {selectedLabel}</p>
              <p className="text-[11px] text-[#DED9D0] mt-0.5">{definition.cameraAngle}</p>
            </div>
            <button
              type="button"
              onClick={() => void startCamera()}
              className="px-4 py-2 rounded-[2px] bg-[#D97850] hover:bg-[#BE603D] text-[#F8F6F0] text-[12px] font-medium transition-colors"
            >
              Start Camera
            </button>
          </div>
        )}

        {/* Tri-state HUD Badge */}
        <div
          role="status"
          className={`absolute left-3 top-3 max-w-[75%] rounded-[4px] border px-3 py-1.5 text-[11px] flex items-center gap-1.5 ${statusColors}`}
        >
          {formStatus === 'GOOD' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#2F5D4A]" aria-hidden="true" />
          ) : formStatus === 'FIX' ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#7A4F17]" aria-hidden="true" />
          ) : (
            <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#68645F]" aria-hidden="true" />
          )}
          <span className="truncate font-medium">
            {formStatus === 'CANT_CHECK' ? "CAN'T CHECK" : formStatus}: {detail}
          </span>
        </div>

        {/* Metrics pill overlay */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="rounded-[4px] bg-[#F8F6F0]/95 border border-[#DED9D0] px-3 py-1.5 flex items-center gap-3 font-mono text-[12px] tabular-nums text-[#171717]">
            <span>
              <strong className="font-semibold">{reps}</strong>{' '}
              <span className="text-[#68645F]">reps</span>
            </span>
            <span>
              <strong className="text-[#BE603D] font-semibold">{score}%</strong>{' '}
              <span className="text-[#68645F]">form</span>
            </span>
            {jointAngle !== null && (
              <span className="text-[#68645F]">{jointAngle}°</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {cameraActive && (
              <button
                type="button"
                onClick={stopCamera}
                className="px-3 py-1.5 rounded-[2px] bg-[#F6E2DF] text-[#7A231D] text-[11px] font-medium"
              >
                Stop
              </button>
            )}
            <Link
              to="/workout/pose"
              className="px-3 py-1.5 rounded-[2px] bg-[#F8F6F0] hover:bg-[#EBE6DC] text-[#171717] text-[11px] font-medium border border-[#DED9D0]"
            >
              Full Studio →
            </Link>
          </div>
        </div>

        {cameraError && (
          <p
            role="alert"
            className="absolute bottom-14 left-3 right-3 rounded-[4px] bg-[#F6E2DF] p-2 text-[11px] text-[#7A231D]"
          >
            {cameraError}
          </p>
        )}
      </div>
    </div>
  )
}
