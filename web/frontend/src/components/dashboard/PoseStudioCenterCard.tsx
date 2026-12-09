import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PoseModelKey } from '@/lib/pose'
import type { RecommendedExercise } from './ActivityNutritionColumn'

const EmbeddedPoseChecker = lazy(() => import('@/components/pose/EmbeddedPoseChecker'))

type BodyView = 'front' | 'side' | 'back'
const AnatomyViewer = lazy(() => import('@/components/anatomy/AnatomyViewer'))
const exampleExercises = [
  'Bench Press',
  'Bicep Curl',
  'Squat',
  'Lateral Raise',
  'Deadlift',
  'Push-Up',
  'Shoulder Press',
  'Lunge',
]

interface PoseSessionItem {
  session_exercise_id: string
  exercise_name: string
  set_number: number
  pose_score: number
  reps_completed?: number | null
  feedback?: string | null
  recorded_at?: string
}

interface PoseStudioCenterCardProps {
  latestPose?: PoseSessionItem | null
  recommendedExercises: RecommendedExercise[]
}

function inferPoseModelKey(name?: string | null): PoseModelKey {
  const n = (name || '').toLowerCase()
  if (n.includes('push')) return 'push_up'
  if (n.includes('curl')) return 'bicep_curl'
  if (n.includes('press') || n.includes('overhead')) return 'shoulder_press'
  if (n.includes('lunge')) return 'lunge'
  return 'squat'
}

export function PoseStudioCenterCard({ latestPose, recommendedExercises }: PoseStudioCenterCardProps) {
  const [view, setView] = useState<BodyView>('front')
  const [liveMode, setLiveMode] = useState(false)

  const [selection, setSelection] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const exercise = selection ?? latestPose?.exercise_name ?? recommendedExercises[0]?.name ?? ''
  const choices = Array.from(
    new Set([exercise, ...recommendedExercises.map((e) => e.name), ...exampleExercises].filter(Boolean)),
  )
  const activeKey = inferPoseModelKey(exercise)
  const hasScore = latestPose?.pose_score != null
  const scoreVal = hasScore ? Math.round(latestPose!.pose_score) : null
  const statusLabel =
    scoreVal == null
      ? 'Ready to analyze'
      : scoreVal >= 85
        ? 'Excellent'
        : scoreVal >= 70
          ? 'Good'
          : 'Needs fix'

  const statusTone =
    scoreVal == null
      ? 'text-[#93D5FF]'
      : scoreVal >= 85
        ? 'text-emerald-400'
        : scoreVal >= 70
          ? 'text-[#93D5FF]'
          : 'text-amber-300'

  return (
    <section
      aria-label="Pose Tracker Studio"
      className="glass-card rounded-[26px] p-5 h-full flex flex-col justify-between gap-4 relative overflow-hidden"
    >
      {/* Ambient spotlight behind figure */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-80 rounded-full bg-[#38BDF8]/[0.09] blur-3xl"
        aria-hidden="true"
      />

      {/* Top Segmented View Tabs + Live Toggle */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="sr-only">Pose Tracker Studio</span>
          <div
            role="tablist"
            aria-label="Anatomical view"
            className="inline-flex items-center p-1 rounded-full bg-[#222735]/90 border border-white/[0.06]"
          >
            {(['front', 'side', 'back'] as const).map((tab) => {
              const selected = !liveMode && view === tab
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setLiveMode(false)
                    setView(tab)
                    setRevision((n) => n + 1)
                  }}
                  className={`px-3.5 py-1 rounded-full text-[12px] capitalize transition-all ${
                    selected
                      ? 'bg-[#93D5FF] text-[#0D131E] font-semibold shadow-sm'
                      : 'text-[#A2ACBE] hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLiveMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-all ${
            liveMode
              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
              : 'bg-white/[0.05] text-[#93D5FF] border-white/[0.1] hover:bg-white/[0.1]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              liveMode ? 'bg-emerald-400 animate-pulse' : 'bg-[#93D5FF]'
            }`}
            aria-hidden="true"
          />
          <span>{liveMode ? 'Live Camera On' : 'Live Camera'}</span>
        </button>
      </div>

      {/* Center Stage: Live Camera Mode OR Sculpted Anatomical Muscle Visualization */}
      {liveMode ? (
        <div className="relative z-10 flex-1 flex flex-col justify-center">
          <Suspense
            fallback={
              <div className="h-72 flex items-center justify-center text-sm text-[#9BA5B8]">
                Loading on-device pose engine…
              </div>
            }
          >
            <EmbeddedPoseChecker
              initialExercise={activeKey}
              onExerciseChange={setSelection}
              onClose={() => setLiveMode(false)}
            />
          </Suspense>
        </div>
      ) : (
        <Suspense
          fallback={
            <div className="h-[340px] grid place-items-center text-sm text-slate-400">
              Loading anatomy viewer…
            </div>
          }
        >
          <AnatomyViewer
            view={view}
            revision={revision}
            exercise={exercise}
            choices={choices}
            onExercise={setSelection}
          />
        </Suspense>
      )}

      {/* Bottom Footer Action Strip */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
        <p className="text-[12px] text-[#9BA5B8] truncate">
          {latestPose ? (
            <>
              <span className={statusTone}>
                {statusLabel}
                {scoreVal != null && ` · ${scoreVal}%`}
              </span>{' '}
              · {latestPose.exercise_name} · Set {latestPose.set_number}
            </>
          ) : (
            'Click Live Camera or open studio to analyze form'
          )}
        </p>
        <Link
          to="/workout/pose"
          className="shrink-0 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#93D5FF] to-[#5CE1E6] text-[#0D131E] text-[12px] font-semibold hover:brightness-110 transition-all"
        >
          Open Studio →
        </Link>
      </div>
    </section>
  )
}
