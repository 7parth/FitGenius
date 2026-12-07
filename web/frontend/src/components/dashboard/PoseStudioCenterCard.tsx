import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PoseModelKey } from '@/lib/pose'
import type { RecommendedExercise } from './ActivityNutritionColumn'

const EmbeddedPoseChecker = lazy(() => import('@/components/pose/EmbeddedPoseChecker'))

type BodyView = 'front' | 'side' | 'back'
type MuscleRegion = 'chest' | 'arms' | 'core' | 'legs' | 'back'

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

function inferHighlightedRegions(
  recommendedExercises: RecommendedExercise[],
  latestPoseName?: string,
): Set<MuscleRegion> {
  const text = `${latestPoseName || ''} ${recommendedExercises.map((e) => e.name).join(' ')}`.toLowerCase()
  const active = new Set<MuscleRegion>()
  if (text.includes('push') || text.includes('bench') || text.includes('chest')) active.add('chest')
  if (text.includes('curl') || text.includes('tricep') || text.includes('press') || text.includes('shoulder')) active.add('arms')
  if (text.includes('squat') || text.includes('lunge') || text.includes('deadlift') || text.includes('leg')) active.add('legs')
  if (text.includes('row') || text.includes('pull') || text.includes('lat')) active.add('back')
  if (text.includes('plank') || text.includes('twist') || text.includes('core')) active.add('core')
  if (active.size === 0) {
    active.add('chest')
    active.add('arms')
    active.add('legs')
  }
  return active
}

export function PoseStudioCenterCard({
  latestPose,
  recommendedExercises,
}: PoseStudioCenterCardProps) {
  const [view, setView] = useState<BodyView>('front')
  const [liveMode, setLiveMode] = useState(false)

  const highlighted = inferHighlightedRegions(recommendedExercises, latestPose?.exercise_name)
  const activeKey = inferPoseModelKey(
    latestPose?.exercise_name ||
      recommendedExercises.find((e) => e.supports_pose_analysis)?.name,
  )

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

  const regionStatusText = (region: MuscleRegion) => {
    if (!highlighted.has(region)) return { text: 'Standby', tone: 'text-[#848FA4]' }
    if (scoreVal != null && scoreVal >= 75) return { text: 'Good', tone: 'text-emerald-400' }
    if (scoreVal != null) return { text: 'Focus', tone: 'text-amber-300' }
    return { text: 'Active', tone: 'text-[#93D5FF]' }
  }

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
              onClose={() => setLiveMode(false)}
            />
          </Suspense>
        </div>
      ) : (
        <div className="relative z-10 flex-1 flex items-center justify-center">
          <div className="relative w-full max-w-[360px] h-[340px] flex items-center justify-center">
            <AnatomicalSvg view={view} highlighted={highlighted} />

            {view === 'front' && (
              <>
                <CalloutBadge className="right-0 top-[20%]" label="Chest" status={regionStatusText('chest')} />
                <CalloutBadge className="right-0 top-[46%]" label="Arms" status={regionStatusText('arms')} />
                <CalloutBadge className="right-0 bottom-[14%]" label="Legs" status={regionStatusText('legs')} />
              </>
            )}

            {view === 'side' && (
              <>
                <CalloutBadge className="right-0 top-[20%]" label="Torso" status={regionStatusText('core')} />
                <CalloutBadge className="right-0 top-[46%]" label="Elbow / Arm" status={regionStatusText('arms')} />
                <CalloutBadge className="right-0 bottom-[16%]" label="Knee Depth" status={regionStatusText('legs')} />
              </>
            )}

            {view === 'back' && (
              <>
                <CalloutBadge className="right-0 top-[22%]" label="Upper Back" status={regionStatusText('back')} />
                <CalloutBadge className="right-0 top-[47%]" label="Triceps" status={regionStatusText('arms')} />
                <CalloutBadge className="right-0 bottom-[16%]" label="Glutes & Hams" status={regionStatusText('legs')} />
              </>
            )}

            {/* Floating Bottom-Left Pose Score & Form Status */}
            <div className="absolute left-0 bottom-3 space-y-2.5">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#8C96A9]">Pose</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`material-symbols-outlined text-base ${statusTone}`}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    {scoreVal == null ? 'sensors' : scoreVal >= 70 ? 'check_circle' : 'warning'}
                  </span>
                  <span className={`text-[13px] font-semibold ${statusTone}`}>
                    {statusLabel}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#8C96A9]">Score</p>
                <p className="font-display text-2xl font-bold text-white tabular-nums leading-tight">
                  {scoreVal != null ? `${scoreVal}%` : '—'}
                </p>
                {latestPose?.exercise_name && (
                  <p className="text-[11px] text-[#9BA5B8] truncate max-w-[125px]">
                    {latestPose.exercise_name}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Footer Action Strip */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
        <p className="text-[12px] text-[#9BA5B8] truncate">
          {latestPose
            ? `Last analyzed: ${latestPose.exercise_name} · Set ${latestPose.set_number}`
            : 'Click Live Camera or open studio to analyze form'}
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

function CalloutBadge({
  label,
  status,
  className,
}: {
  label: string
  status: { text: string; tone: string }
  className: string
}) {
  return (
    <div className={`absolute ${className} text-right`}>
      <p className="text-[12px] font-medium text-[#D6DCE8] leading-none">{label}</p>
      <p className={`text-[12px] font-semibold mt-1 leading-none ${status.tone}`}>
        {status.text}
      </p>
    </div>
  )
}

function AnatomicalSvg({
  view,
  highlighted,
}: {
  view: BodyView
  highlighted: Set<MuscleRegion>
}) {
  const chestOn = highlighted.has('chest')
  const armsOn = highlighted.has('arms')
  const coreOn = highlighted.has('core')
  const legsOn = highlighted.has('legs')
  const backOn = highlighted.has('back')

  return (
    <svg viewBox="0 0 260 330" className="w-64 h-[330px]" role="img" aria-label={`${view} anatomical muscle map`}>
      <defs>
        <linearGradient id="headMetallic" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#BAC4D6" />
          <stop offset="60%" stopColor="#6B768B" />
          <stop offset="100%" stopColor="#353E51" />
        </linearGradient>
        <linearGradient id="boneMetallic" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#94A0B5" />
          <stop offset="100%" stopColor="#454E63" />
        </linearGradient>
        <linearGradient id="muscleActive" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F07B56" />
          <stop offset="50%" stopColor="#D65232" />
          <stop offset="100%" stopColor="#9A311F" />
        </linearGradient>
        <linearGradient id="muscleRest" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A64635" />
          <stop offset="100%" stopColor="#65261E" />
        </linearGradient>
      </defs>

      {view === 'side' ? (
        <g>
          {/* Biomechanical alignment plumb guide */}
          <line x1="115" y1="24" x2="115" y2="310" stroke="#93D5FF" strokeOpacity="0.25" strokeDasharray="3 4" strokeWidth="1.3" />
          {/* Head + Jaw */}
          <path d="M110 22 C123 22, 130 33, 128 45 C127 52, 122 57, 114 58 L104 57 C99 52, 98 42, 99 34 C101 26, 105 22, 110 22 Z" fill="url(#headMetallic)" />
          <path d="M104 56 L118 57 L123 73 L100 74 Z" fill="url(#boneMetallic)" />
          {/* Torso / Pectoral lateral */}
          <path d="M115 73 C136 78, 138 106, 121 118 L100 112 L99 75 Z" fill={chestOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.35" />
          {/* Obliques / Core */}
          <path d="M100 112 C116 116, 124 126, 120 158 L97 152 C94 134, 96 122, 100 112 Z" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Anterior/Medial Deltoid + Bicep/Tricep */}
          <path d="M105 74 C93 77, 89 92, 94 104 L111 102 C116 90, 113 77, 105 74 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <path d="M94 104 C90 121, 93 137, 100 148 L112 145 C113 130, 112 115, 110 103 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Forearm & Hand */}
          <path d="M100 148 L111 146 C115 162, 119 178, 122 192 L114 195 C107 179, 102 163, 100 148 Z" fill="url(#boneMetallic)" />
          {/* Glutes + Quadriceps + Hamstrings */}
          <path d="M97 152 C83 166, 84 192, 95 224 L118 224 C126 196, 127 172, 120 158 Z" fill={legsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.3" />
          {/* Lower leg / Foot */}
          <path d="M97 224 C91 247, 94 275, 100 296 L116 300 L122 296 L114 290 L116 225 Z" fill="url(#boneMetallic)" />
          {/* Callout anchor lines */}
          <circle cx="115" cy="94" r="3.5" fill="#93D5FF" />
          <line x1="119" y1="94" x2="205" y2="70" stroke="#93D5FF" strokeOpacity="0.45" strokeDasharray="2 3" />
          <circle cx="105" cy="144" r="3.5" fill="#4EDEA3" />
          <line x1="109" y1="144" x2="205" y2="150" stroke="#4EDEA3" strokeOpacity="0.45" strokeDasharray="2 3" />
          <circle cx="112" cy="224" r="3.5" fill="#93D5FF" />
          <line x1="116" y1="224" x2="205" y2="256" stroke="#93D5FF" strokeOpacity="0.45" strokeDasharray="2 3" />
        </g>
      ) : view === 'back' ? (
        <g>
          {/* Head & Traps */}
          <ellipse cx="112" cy="37" rx="14" ry="17" fill="url(#headMetallic)" />
          <path d="M94 60 L112 50 L130 60 L118 88 L106 88 Z" fill={backOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Lats & Rhomboids */}
          <path d="M80 76 C78 96, 86 122, 102 142 L111 142 L111 84 Z" fill={backOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.28" />
          <path d="M144 76 C146 96, 138 122, 122 142 L113 142 L113 84 Z" fill={backOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.28" />
          {/* Posterior Delts & Triceps */}
          <path d="M80 71 C64 76, 61 95, 68 119 L79 116 C82 100, 82 86, 80 71 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <path d="M144 71 C160 76, 163 95, 156 119 L145 116 C142 100, 142 86, 144 71 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Forearms + Hands */}
          <path d="M68 120 L78 120 C73 142, 66 164, 58 182 L49 177 C54 156, 61 138, 68 120 Z" fill="url(#boneMetallic)" />
          <path d="M156 120 L146 120 C151 142, 158 164, 166 182 L175 177 C170 156, 163 138, 156 120 Z" fill="url(#boneMetallic)" />
          {/* Glutes */}
          <path d="M88 143 C84 158, 86 174, 111 178 L111 144 Z" fill={legsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <path d="M136 143 C140 158, 138 174, 113 178 L113 144 Z" fill={legsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Hamstrings */}
          <path d="M88 176 L109 180 C107 204, 104 226, 98 238 L86 238 C84 214, 84 194, 88 176 Z" fill={legsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <path d="M136 176 L115 180 C117 204, 120 226, 126 238 L138 238 C140 214, 140 194, 136 176 Z" fill={legsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Calves / Ankles */}
          <path d="M86 240 C80 258, 84 282, 88 308 L98 308 L100 240 Z" fill="url(#boneMetallic)" />
          <path d="M138 240 C144 258, 140 282, 136 308 L126 308 L124 240 Z" fill="url(#boneMetallic)" />
          {/* Pointer connectors */}
          <circle cx="132" cy="96" r="3.5" fill="#93D5FF" />
          <line x1="136" y1="96" x2="205" y2="76" stroke="#93D5FF" strokeOpacity="0.45" strokeDasharray="2 3" />
          <circle cx="156" cy="112" r="3.5" fill="#4EDEA3" />
          <line x1="160" y1="112" x2="205" y2="155" stroke="#4EDEA3" strokeOpacity="0.45" strokeDasharray="2 3" />
          <circle cx="130" cy="206" r="3.5" fill="#93D5FF" />
          <line x1="134" y1="206" x2="205" y2="256" stroke="#93D5FF" strokeOpacity="0.45" strokeDasharray="2 3" />
        </g>
      ) : (
        <g>
          {/* Head & Traps Neck */}
          <ellipse cx="112" cy="36" rx="14" ry="17" fill="url(#headMetallic)" />
          <path d="M101 51 C106 58, 118 58, 123 51 L133 66 L91 66 Z" fill="url(#boneMetallic)" />
          {/* Sculpted Pectorals */}
          <path d="M79 68 C91 64, 104 66, 111 72 L111 102 C95 104, 80 96, 77 82 Z" fill={chestOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.38" />
          <path d="M145 68 C133 64, 120 66, 113 72 L113 102 C129 104, 144 96, 147 82 Z" fill={chestOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.38" />
          {/* Pectoral striations */}
          <line x1="84" y1="80" x2="106" y2="85" stroke="#FFD6C4" strokeOpacity="0.24" strokeWidth="1" />
          <line x1="140" y1="80" x2="118" y2="85" stroke="#FFD6C4" strokeOpacity="0.24" strokeWidth="1" />
          {/* Anterior Deltoids + Biceps (sculpted tapered contours) */}
          <path d="M77 68 C62 72, 58 88, 63 102 L77 98 C79 86, 79 76, 77 68 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <path d="M147 68 C162 72, 166 88, 161 102 L147 98 C145 86, 145 76, 147 68 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <path d="M63 103 C57 118, 60 134, 67 146 L77 142 C79 128, 79 114, 77 100 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <path d="M161 103 C167 118, 164 134, 157 146 L147 142 C145 128, 145 114, 147 100 Z" fill={armsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Tapered Forearms & Hands */}
          <path d="M66 146 L76 144 C71 164, 63 184, 54 198 L46 193 C51 174, 58 158, 66 146 Z" fill="url(#boneMetallic)" />
          <path d="M158 146 L148 144 C153 164, 161 184, 170 198 L178 193 C173 174, 166 158, 158 146 Z" fill="url(#boneMetallic)" />
          {/* Rectus Abdominis + Obliques */}
          <path d="M84 102 L94 106 L94 156 L84 150 C81 134, 81 116, 84 102 Z" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} opacity="0.88" />
          <path d="M140 102 L130 106 L130 156 L140 150 C143 134, 143 116, 140 102 Z" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} opacity="0.88" />
          <rect x="97" y="106" width="13" height="14" rx="4" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <rect x="114" y="106" width="13" height="14" rx="4" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <rect x="98" y="123" width="12" height="14" rx="4" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <rect x="114" y="123" width="12" height="14" rx="4" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <rect x="99" y="140" width="11" height="14" rx="4" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          <rect x="114" y="140" width="11" height="14" rx="4" fill={coreOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} />
          {/* Quadriceps Teardrop + Sweep */}
          <path d="M85 162 C78 184, 80 212, 88 238 L106 238 C110 214, 110 184, 108 164 Z" fill={legsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.32" />
          <path d="M139 162 C146 184, 144 212, 136 238 L118 238 C114 214, 114 184, 116 164 Z" fill={legsOn ? 'url(#muscleActive)' : 'url(#muscleRest)'} stroke="#FFB496" strokeOpacity="0.32" />
          {/* Lower Legs / Ankles */}
          <path d="M88 242 C82 262, 85 288, 90 310 L102 310 L104 242 Z" fill="url(#boneMetallic)" />
          <path d="M136 242 C142 262, 139 288, 134 310 L122 310 L120 242 Z" fill="url(#boneMetallic)" />
          {/* Callout pointers matching Right Callout Badges */}
          <circle cx="132" cy="82" r="3.5" fill="#93D5FF" />
          <line x1="136" y1="82" x2="205" y2="70" stroke="#93D5FF" strokeOpacity="0.48" strokeDasharray="2 3" />
          <circle cx="158" cy="124" r="3.5" fill="#4EDEA3" />
          <line x1="162" y1="124" x2="205" y2="150" stroke="#4EDEA3" strokeOpacity="0.48" strokeDasharray="2 3" />
          <circle cx="132" cy="216" r="3.5" fill="#93D5FF" />
          <line x1="136" y1="216" x2="205" y2="256" stroke="#93D5FF" strokeOpacity="0.48" strokeDasharray="2 3" />
        </g>
      )}
    </svg>
  )
}
