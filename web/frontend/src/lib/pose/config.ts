/**
 * Per-exercise configuration for the pose rep-counting engine.
 *
 * Exports `PoseModelKey`, `PostureCheckKey`, `ExerciseConfig`, and
 * `EXERCISE_CONFIG` — covering all five pose-supported exercises:
 * squat, push_up, bicep_curl, shoulder_press, and lunge.
 *
 * Angle thresholds deliberately separate:
 * - Lenient counting range (`downAngle` / `upAngle`) so slightly shallow
 *   or rushed reps are still counted rather than dropped.
 * - Stricter good-form targets (`targetDepthDeg` / `targetUpDeg`) used to
 *   grade each counted rep as GOOD vs FIX.
 * - Safe `calibrationBounds` so recorded session min/max values can adapt
 *   thresholds without drifting into non-reps.
 */

const L_SHOULDER = 11;
const R_SHOULDER = 12;
const L_ELBOW = 13;
const R_ELBOW = 14;
const L_WRIST = 15;
const R_WRIST = 16;
const L_HIP = 23;
const R_HIP = 24;
const L_KNEE = 25;
const R_KNEE = 26;
const L_ANKLE = 27;
const R_ANKLE = 28;

export type PoseModelKey =
  | 'squat'
  | 'push_up'
  | 'bicep_curl'
  | 'shoulder_press'
  | 'lunge';

export type PostureCheckKey =
  | 'squat_torso_lean'
  | 'pushup_hip'
  | 'curl_elbow_drift'
  | 'press_back_lean'
  | 'lunge_torso_upright';

export type JointTriple = [number, number, number];

export type PrimaryJoints = JointTriple | { left: JointTriple; right: JointTriple };

/**
 * - 'best': bilateral exercises — track whichever side has better visibility.
 * - 'alternating': unilateral/alternating exercises — track left and right
 *   independently while preventing double-counting simultaneous bilateral reps.
 * - 'strict' / 'either': legacy aliases preserved for external/test compatibility.
 */
export type SideMode = 'best' | 'alternating' | 'strict' | 'either';

export interface CalibrationBounds {
  minBottomDeg: number;
  maxBottomDeg: number;
  minTopDeg: number;
  maxTopDeg: number;
}

export interface ExerciseConfig {
  key: PoseModelKey;
  primaryJoints: PrimaryJoints;
  /** Lenient bottom threshold (deg) to count a rep. */
  downAngle: number;
  /** Lenient top threshold (deg) to complete/lockout a rep. */
  upAngle: number;
  /** Minimum hysteresis margin (deg). */
  hysteresisDeg: number;
  /** Baseline EMA smoothing alpha (0 < alpha <= 1). */
  smoothingAlpha: number;
  /** Minimum adaptive EMA alpha during slow motion (anti-jitter). */
  smoothingAlphaMin?: number;
  /** Maximum adaptive EMA alpha during fast reps (preserves peaks). */
  smoothingAlphaMax?: number;
  /** Per-landmark visibility gate (~0.5 avoids dropping good webcam frames). */
  visibilityMin: number;
  /** Strict bottom depth (deg) required for GOOD form grade. */
  targetDepthDeg?: number;
  /** Strict top/lockout angle (deg) required for GOOD form grade (e.g. shoulder press). */
  targetUpDeg?: number;
  /** Safe min/max limits for ROM threshold calibration. */
  calibrationBounds?: CalibrationBounds;
  posture: PostureCheckKey[];
  /** Required camera placement shown prominently before starting. */
  cameraAngle: string;
  sideMode: SideMode;
}

const LEFT_KNEE_TRIPLE: JointTriple = [L_HIP, L_KNEE, L_ANKLE];
const RIGHT_KNEE_TRIPLE: JointTriple = [R_HIP, R_KNEE, R_ANKLE];
const LEFT_ELBOW_TRIPLE: JointTriple = [L_SHOULDER, L_ELBOW, L_WRIST];
const RIGHT_ELBOW_TRIPLE: JointTriple = [R_SHOULDER, R_ELBOW, R_WRIST];

export const EXERCISE_CONFIG: Record<PoseModelKey, ExerciseConfig> = {
  squat: {
    key: 'squat',
    primaryJoints: { left: LEFT_KNEE_TRIPLE, right: RIGHT_KNEE_TRIPLE },
    downAngle: 112,
    upAngle: 155,
    hysteresisDeg: 8,
    smoothingAlpha: 0.55,
    smoothingAlphaMin: 0.45,
    smoothingAlphaMax: 0.88,
    visibilityMin: 0.5,
    targetDepthDeg: 100,
    calibrationBounds: {
      minBottomDeg: 75,
      maxBottomDeg: 120,
      minTopDeg: 145,
      maxTopDeg: 170,
    },
    posture: ['squat_torso_lean'],
    cameraAngle: 'Side or 45° angle — head to ankles visible',
    sideMode: 'best',
  },

  push_up: {
    key: 'push_up',
    primaryJoints: { left: LEFT_ELBOW_TRIPLE, right: RIGHT_ELBOW_TRIPLE },
    downAngle: 110,
    upAngle: 155,
    hysteresisDeg: 8,
    smoothingAlpha: 0.55,
    smoothingAlphaMin: 0.45,
    smoothingAlphaMax: 0.88,
    visibilityMin: 0.5,
    targetDepthDeg: 98,
    calibrationBounds: {
      minBottomDeg: 75,
      maxBottomDeg: 118,
      minTopDeg: 145,
      maxTopDeg: 172,
    },
    posture: ['pushup_hip'],
    cameraAngle: 'Side view — head, hips, knees, and wrists visible',
    sideMode: 'best',
  },

  bicep_curl: {
    key: 'bicep_curl',
    primaryJoints: { left: LEFT_ELBOW_TRIPLE, right: RIGHT_ELBOW_TRIPLE },
    downAngle: 72,
    upAngle: 145,
    hysteresisDeg: 8,
    smoothingAlpha: 0.55,
    smoothingAlphaMin: 0.45,
    smoothingAlphaMax: 0.88,
    visibilityMin: 0.5,
    targetDepthDeg: 58,
    calibrationBounds: {
      minBottomDeg: 40,
      maxBottomDeg: 82,
      minTopDeg: 135,
      maxTopDeg: 170,
    },
    posture: ['curl_elbow_drift'],
    cameraAngle: 'Front or 45° angle — shoulders, elbows, and wrists visible',
    sideMode: 'alternating',
  },

  shoulder_press: {
    key: 'shoulder_press',
    primaryJoints: { left: LEFT_ELBOW_TRIPLE, right: RIGHT_ELBOW_TRIPLE },
    downAngle: 105,
    upAngle: 145,
    hysteresisDeg: 8,
    smoothingAlpha: 0.55,
    smoothingAlphaMin: 0.45,
    smoothingAlphaMax: 0.88,
    visibilityMin: 0.5,
    targetDepthDeg: 98,
    targetUpDeg: 155,
    calibrationBounds: {
      minBottomDeg: 75,
      maxBottomDeg: 112,
      minTopDeg: 140,
      maxTopDeg: 172,
    },
    posture: ['press_back_lean'],
    cameraAngle: 'Front or 45° angle — hips to wrists visible overhead',
    sideMode: 'alternating',
  },

  lunge: {
    key: 'lunge',
    primaryJoints: { left: LEFT_KNEE_TRIPLE, right: RIGHT_KNEE_TRIPLE },
    downAngle: 112,
    upAngle: 155,
    hysteresisDeg: 8,
    smoothingAlpha: 0.55,
    smoothingAlphaMin: 0.45,
    smoothingAlphaMax: 0.88,
    visibilityMin: 0.5,
    targetDepthDeg: 100,
    calibrationBounds: {
      minBottomDeg: 75,
      maxBottomDeg: 120,
      minTopDeg: 145,
      maxTopDeg: 170,
    },
    posture: ['lunge_torso_upright'],
    cameraAngle: 'Side or 45° angle — full body from head to ankles visible',
    sideMode: 'alternating',
  },
};
