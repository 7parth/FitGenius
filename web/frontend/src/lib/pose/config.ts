/**
 * Per-exercise configuration for the pose rep-counting engine.
 *
 * Exports `PoseModelKey`, `PostureCheckKey`, `ExerciseConfig`, and
 * `EXERCISE_CONFIG` — a single object keyed by `pose_model_key` covering
 * all five pose-supported exercises: squat, push_up, bicep_curl,
 * shoulder_press, and lunge.
 *
 * This module is self-contained: it declares local landmark index constants
 * rather than importing from landmarks.ts so that dependent skeletons
 * (landmarks.ts, engine.ts, feedback.ts) can still import types from this
 * file without circular or missing-export errors during incremental
 * development.
 *
 * Satisfies Requirements 4.7, 4.8.
 */

// ---------------------------------------------------------------------------
// Primitive landmark index constants (MediaPipe Pose, 33-keypoint model).
// A fuller named map lives in landmarks.ts; these local copies keep
// config.ts self-contained so that engine/feedback skeletons compile.
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Exported types
// ---------------------------------------------------------------------------

/** pose_model_key values recognised by the engine. */
export type PoseModelKey =
  | 'squat'
  | 'push_up'
  | 'bicep_curl'
  | 'shoulder_press'
  | 'lunge';

/**
 * Identifiers for the per-exercise posture checks implemented in
 * feedback.ts. Using a string-literal union keeps the feedback module
 * decoupled from magic strings.
 */
export type PostureCheckKey =
  | 'squat_torso_lean'
  | 'pushup_hip'
  | 'curl_elbow_drift'
  | 'press_back_lean'
  | 'lunge_torso_upright';

/**
 * A triple of MediaPipe Pose landmark indices: [proximal, vertex, distal].
 * The interior angle at the vertex landmark is used for rep counting.
 */
export type JointTriple = [number, number, number];

/**
 * Primary joint triple(s) for the tracked limb.
 *
 * - `JointTriple`: a single triple for bilateral/symmetric exercises where
 *   the engine always uses the left side (squat, push_up with sideMode
 *   'strict').
 * - `{ left; right }`: per-side triples for exercises where the engine picks
 *   the better-visible side (bicep_curl, shoulder_press, lunge with sideMode
 *   'either').
 */
export type PrimaryJoints = JointTriple | { left: JointTriple; right: JointTriple };

/** Side-selection behaviour for the rep engine. */
export type SideMode = 'strict' | 'either';

/**
 * Complete per-exercise configuration consumed by the rep-counting engine
 * and the feedback module.
 *
 * Angle convention: all angles are interior angles at the vertex landmark,
 * in degrees (0–180). `downAngle` is the bottom of the movement (smaller
 * value for most exercises); `upAngle` is the top / starting position
 * (larger value). The state machine is uniform across all exercises — no
 * direction flags.
 *
 * shoulder_press note: `downAngle` 95 is the bar-at-shoulders position
 * (elbow deeply flexed); `upAngle` 150 is arms-overhead / lockout. The
 * rep starts extended and deepens on the down phase, identical to every
 * other exercise in this list.
 */
export interface ExerciseConfig {
  /** pose_model_key this config belongs to. */
  key: PoseModelKey;
  /** Landmark triple(s) used to compute the primary joint angle. */
  primaryJoints: PrimaryJoints;
  /** Smoothed angle (deg) at/below which the rep enters the target phase. */
  downAngle: number;
  /** Smoothed angle (deg) at/above which the rep closes and count increments. */
  upAngle: number;
  /** Minimum margin (deg) past a threshold before a phase transition fires. */
  hysteresisDeg: number;
  /** EMA smoothing factor applied to the raw joint angle (0 < alpha ≤ 1). */
  smoothingAlpha: number;
  /** Per-landmark visibility gate; below this, counting pauses. */
  visibilityMin: number;
  /** Full-ROM reference for scoring/cues. Defaults to `downAngle` when omitted. */
  targetDepthDeg?: number;
  /** Which posture checks apply to this exercise. */
  posture: PostureCheckKey[];
  /** Human-readable camera positioning guidance shown by the page. */
  cameraAngle: string;
  /** Side-selection mode: 'strict' always uses left; 'either' picks best side. */
  sideMode: SideMode;
}

// ---------------------------------------------------------------------------
// Reusable joint-triple literals
// ---------------------------------------------------------------------------

/** Knee angle — left hip→knee→ankle. */
const LEFT_KNEE_TRIPLE: JointTriple = [L_HIP, L_KNEE, L_ANKLE];
/** Knee angle — right hip→knee→ankle. */
const RIGHT_KNEE_TRIPLE: JointTriple = [R_HIP, R_KNEE, R_ANKLE];
/** Elbow angle — left shoulder→elbow→wrist. */
const LEFT_ELBOW_TRIPLE: JointTriple = [L_SHOULDER, L_ELBOW, L_WRIST];
/** Elbow angle — right shoulder→elbow→wrist. */
const RIGHT_ELBOW_TRIPLE: JointTriple = [R_SHOULDER, R_ELBOW, R_WRIST];

// ---------------------------------------------------------------------------
// EXERCISE_CONFIG
// ---------------------------------------------------------------------------

/**
 * Single exported configuration record. The five entries provide all
 * per-exercise thresholds, landmark triples, and metadata used by the
 * engine and feedback modules.
 *
 * Values are tuned against the existing working squat/curl numbers in the
 * legacy `PoseAnalysisPage.tsx` and adjusted for the remaining exercises.
 */
export const EXERCISE_CONFIG: Record<PoseModelKey, ExerciseConfig> = {
  /**
   * Squat — knee angle (hip–knee–ankle), front-facing camera.
   * Tracks the left knee; both knees follow the same arc for a bilateral
   * squat, so strict-left is sufficient without duplicating work.
   */
  squat: {
    key: 'squat',
    primaryJoints: LEFT_KNEE_TRIPLE,
    downAngle: 100,
    upAngle: 155,
    hysteresisDeg: 10,
    smoothingAlpha: 0.35,
    visibilityMin: 0.45,
    targetDepthDeg: 100,
    posture: ['squat_torso_lean'],
    cameraAngle: 'Front or 45° — full body visible',
    sideMode: 'strict',
  },

  /**
   * Push-up — elbow angle (shoulder–elbow–wrist), side-on camera.
   * Left-side landmarks are reliable from a right-side view; strict is
   * correct for a parallel bilateral movement.
   */
  push_up: {
    key: 'push_up',
    primaryJoints: LEFT_ELBOW_TRIPLE,
    downAngle: 100,
    upAngle: 155,
    hysteresisDeg: 10,
    smoothingAlpha: 0.35,
    visibilityMin: 0.45,
    targetDepthDeg: 100,
    posture: ['pushup_hip'],
    cameraAngle: 'Side view — shoulder to wrist aligned',
    sideMode: 'strict',
  },

  /**
   * Bicep curl — elbow angle (shoulder–elbow–wrist), per side.
   * downAngle 55 = fully curled (elbow deeply flexed);
   * upAngle 145 = arm extended. Engine picks the visible/active side.
   */
  bicep_curl: {
    key: 'bicep_curl',
    primaryJoints: { left: LEFT_ELBOW_TRIPLE, right: RIGHT_ELBOW_TRIPLE },
    downAngle: 55,
    upAngle: 145,
    hysteresisDeg: 10,
    smoothingAlpha: 0.35,
    visibilityMin: 0.45,
    targetDepthDeg: 55,
    posture: ['curl_elbow_drift'],
    cameraAngle: 'Side or 45° — elbow anchor visible',
    sideMode: 'either',
  },

  /**
   * Shoulder press — elbow angle (shoulder–elbow–wrist), per side.
   * downAngle 95 = bar at shoulders (elbow flexed, start of press);
   * upAngle 150 = arms overhead / lockout. No direction inversion needed;
   * the uniform state machine handles these explicit numbers correctly.
   */
  shoulder_press: {
    key: 'shoulder_press',
    primaryJoints: { left: LEFT_ELBOW_TRIPLE, right: RIGHT_ELBOW_TRIPLE },
    downAngle: 95,
    upAngle: 150,
    hysteresisDeg: 10,
    smoothingAlpha: 0.35,
    visibilityMin: 0.45,
    targetDepthDeg: 95,
    posture: ['press_back_lean'],
    cameraAngle: 'Side or front — full arm visible',
    sideMode: 'either',
  },

  /**
   * Lunge — front-knee angle (hip–knee–ankle), per side.
   * Engine resolves which leg is stepping forward by picking the
   * better-visible knee each rep.
   */
  lunge: {
    key: 'lunge',
    primaryJoints: { left: LEFT_KNEE_TRIPLE, right: RIGHT_KNEE_TRIPLE },
    downAngle: 100,
    upAngle: 155,
    hysteresisDeg: 10,
    smoothingAlpha: 0.35,
    visibilityMin: 0.45,
    targetDepthDeg: 100,
    posture: ['lunge_torso_upright'],
    cameraAngle: 'Front — full legs visible',
    sideMode: 'either',
  },
};
