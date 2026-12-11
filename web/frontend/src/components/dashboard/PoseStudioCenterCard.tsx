import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PoseModelKey } from '@/lib/pose'
import type { RecommendedExercise } from './ActivityNutritionColumn'
import RubberSegment from '@/components/ui/RubberSegment'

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
      ? 'text-[#2F4858]'
      : scoreVal >= 85
        ? 'text-[#2F5D4A]'
        : scoreVal >= 70
          ? 'text-[#2F4858]'
          : 'text-[#BE603D]'

  return (
    <section
      aria-label="Pose Tracker Studio"
      className="rounded-[6px] border border-[#DED9D0] bg-[#F8F6F0] p-5 h-full flex flex-col justify-between gap-4 relative overflow-hidden"
    >
      {/* Top Segmented View Tabs + Live Toggle */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="sr-only">Pose Tracker Studio</span>
          <RubberSegment
            items={(['front', 'side', 'back'] as const).map((tab) => ({ value: tab, label: tab }))}
            value={view}
            onChange={(tab) => {
              setLiveMode(false)
              setView(tab as BodyView)
              setRevision((n) => n + 1)
            }}
            itemRole="tab"
            aria-label="Anatomical view"
            size="sm"
            radius={4}
            trackColor="#F1EEE6"
            thumbColor="#191919"
            textColor="#68645F"
            activeTextColor="#F8F6F0"
          />
        </div>

        <button
          type="button"
          onClick={() => setLiveMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium border transition-colors ${
            liveMode
              ? 'bg-[#E7EFEA] text-[#2F5D4A] border-[#2F5D4A]'
              : 'bg-[#F8F6F0] text-[#171717] border-[#DED9D0] hover:bg-[#EBE6DC]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              liveMode ? 'bg-[#2F5D4A]' : 'bg-[#D97850]'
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
              <div className="h-72 flex items-center justify-center text-sm text-[#68645F]">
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
            <div className="h-[340px] grid place-items-center text-sm text-[#68645F]">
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
      <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-[#DED9D0]">
        <p className="text-[12px] text-[#68645F] truncate">
          {latestPose ? (
            <>
              <span className={`font-semibold ${statusTone}`}>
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
          className="shrink-0 px-3.5 py-1.5 rounded-[2px] bg-[#191919] text-[#F8F6F0] text-[12px] font-semibold hover:bg-[#D97850] transition-colors"
        >
          Open Studio →
        </Link>
      </div>
    </section>
  )
}
