/**
 * Technique feedback: range-of-motion and posture checks, cue priority.
 *
 * Pure functions of (frame, config) producing `TechniqueCue`
 * ({ id, text, priority }): depth attainment for all five exercises, squat
 * torso lean, push-up hip sag/pike, bicep-curl elbow drift, shoulder-press
 * back lean, lunge torso upright. Priority convention: LOWER numbers mean
 * HIGHER importance (visibility = 1, depth = 2, posture = 3); ties are
 * broken by array order (earliest wins).
 *
 * The `Phase` type lives here (not in engine.ts) so engine.ts can import
 * it without a circular dependency — engine.ts imports `Phase` from this
 * module.
 *
 * Satisfies Requirements 5.1–5.2.
 */

import type { ExerciseConfig, PostureCheckKey } from './config';
import { MediaPipeLandmarkIndex, type Landmark } from './landmarks';
import { jointAngle, verticalDeviation } from './geometry';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Rep-phase state machine values, driven by the smoothed primary joint
 * angle in engine.ts. Exported here (rather than from engine.ts) so that
 * feedback.ts does not create an import cycle: engine.ts imports Phase
 * from this module.
 */
export type Phase = 'rest' | 'target' | 'closing';

/** A single, prioritized technique instruction shown to the user. */
export interface TechniqueCue {
  id: string;
  text: string;
  priority: number;
}

// ---------------------------------------------------------------------------
// Priority convention (documented, shared by all cue constructors)
// ---------------------------------------------------------------------------
// Lower number = higher importance:
//   1 — visibility / tracking (owned by engine.ts)
//   2 — depth / range of motion
//   3 — posture
// Ties in `prioritizeCues` are broken by array order (first wins).

const PRIORITY_DEPTH = 2;
const PRIORITY_POSTURE = 3;

/** Depth tolerance (deg): being within this of target counts as full depth. */
const DEPTH_TOLERANCE_DEG = 10;

// ---------------------------------------------------------------------------
// Depth check
// ---------------------------------------------------------------------------

/**
 * Emit a range-of-motion cue when the reached (smoothed) angle is more
 * than `DEPTH_TOLERANCE_DEG` short of the configured `targetDepthDeg`
 * while the rep is in its target phase — i.e. the user did not get deep
 * enough. `targetDepthDeg` defaults to `downAngle` when omitted.
 *
 * The engine is expected to call this with the extreme angle reached
 * during the target phase (or the current smoothed angle while in the
 * target phase); a rep that never enters the target phase produces no
 * depth cue here (partial-rep handling belongs to the engine's form
 * score).
 *
 * Validates: Requirements 5.1.
 */
export function checkDepth(
  smoothedAngle: number,
  config: ExerciseConfig,
  phase: Phase,
): TechniqueCue | null {
  if (phase !== 'target') {
    return null;
  }

  const target = config.targetDepthDeg ?? config.downAngle;
  if (smoothedAngle <= target - DEPTH_TOLERANCE_DEG) {
    return null;
  }

  const text = DEPTH_CUE_TEXT[config.key];
  return {
    id: `depth_${config.key}`,
    text,
    priority: PRIORITY_DEPTH,
  };
}

/** Per-exercise depth cue text (AC 5.1's "e.g." phrasing). */
const DEPTH_CUE_TEXT: Record<ExerciseConfig['key'], string> = {
  squat: 'Squat deeper — aim for thighs parallel',
  push_up: 'Go lower — chest toward the floor',
  bicep_curl: 'Curl higher — full range of motion',
  shoulder_press: 'Press higher — full lockout',
  lunge: 'Lunge deeper — front knee to 90°',
};

// ---------------------------------------------------------------------------
// Posture checks
// ---------------------------------------------------------------------------

/**
 * Run every posture check listed in `config.posture` for the given frame
 * and resolved `side`, returning the highest-priority active violation
 * (or null when form is clean).
 *
 * Validates: Requirements 5.2.
 */
export function checkPosture(
  landmarks: Landmark[],
  config: ExerciseConfig,
  side: 'left' | 'right',
  aspect: number,
): TechniqueCue | null {
  const cues: (TechniqueCue | null)[] = [];
  for (const check of config.posture) {
    cues.push(POSTURE_CHECKS[check](landmarks, side, aspect));
  }
  return prioritizeCues(cues);
}

/** Signature of an individual posture check. */
type PostureCheck = (
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
) => TechniqueCue | null;

/** Same-side landmark lookup with an existence guard. */
function lm(landmarks: Landmark[], index: number): Landmark | null {
  const l = landmarks[index];
  return l && typeof l.x === 'number' ? l : null;
}

/** Index pair for a left/right landmark name suffix, e.g. (SHOULDER) -> [11, 12]. */
function sideIndex(left: number, right: number, side: 'left' | 'right'): number {
  return side === 'left' ? left : right;
}

/**
 * Squat torso lean: the torso (shoulder→hip) should tilt only slightly
 * more than the femur (hip→knee) during a squat. When the torso's
 * vertical deviation exceeds the femur's by more than 25°, the chest is
 * dropping and the hips are rising too early — "Chest up".
 */
function checkSquatTorsoLean(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
): TechniqueCue | null {
  const shoulder = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_SHOULDER, MediaPipeLandmarkIndex.RIGHT_SHOULDER, side));
  const hip = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_HIP, MediaPipeLandmarkIndex.RIGHT_HIP, side));
  const knee = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_KNEE, MediaPipeLandmarkIndex.RIGHT_KNEE, side));
  if (!shoulder || !hip || !knee) {
    return null;
  }

  const torsoDeviation = verticalDeviation(shoulder, hip, aspect);
  const femurDeviation = verticalDeviation(hip, knee, aspect);
  if (torsoDeviation - femurDeviation > 25) {
    return {
      id: 'squat_torso_lean',
      text: 'Chest up — reduce forward lean',
      priority: PRIORITY_POSTURE,
    };
  }
  return null;
}

/**
 * Push-up hip sag or pike: the shoulder–hip–knee line should stay
 * straight (160–180°). Outside that band the hips are sagging or piking.
 */
function checkPushupHip(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
): TechniqueCue | null {
  const shoulder = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_SHOULDER, MediaPipeLandmarkIndex.RIGHT_SHOULDER, side));
  const hip = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_HIP, MediaPipeLandmarkIndex.RIGHT_HIP, side));
  const knee = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_KNEE, MediaPipeLandmarkIndex.RIGHT_KNEE, side));
  if (!shoulder || !hip || !knee) {
    return null;
  }

  const angle = jointAngle(shoulder, hip, knee, aspect);
  if (angle < 160 || angle > 180) {
    return {
      id: 'pushup_hip',
      text: 'Squeeze glutes — keep hips in line',
      priority: PRIORITY_POSTURE,
    };
  }
  return null;
}

/**
 * Bicep curl elbow drift.
 *
 * SIMPLIFICATION (documented per spec): the design tracks the elbow's
 * displacement from its rep-start anchor, but `checkPosture` is
 * stateless per frame. As an approximation we compare the elbow's
 * normalized x to the same side's shoulder x (a reasonable stationary
 * anchor for a strict curl) and flag drift when the deviation exceeds
 * 0.07 normalized units. The per-rep baseline refinement can be layered
 * on by a stateful caller later without changing this signature.
 */
function checkCurlElbowDrift(
  landmarks: Landmark[],
  side: 'left' | 'right',
  _aspect: number,
): TechniqueCue | null {
  const shoulder = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_SHOULDER, MediaPipeLandmarkIndex.RIGHT_SHOULDER, side));
  const elbow = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_ELBOW, MediaPipeLandmarkIndex.RIGHT_ELBOW, side));
  if (!shoulder || !elbow) {
    return null;
  }

  const drift = Math.abs(elbow.x - shoulder.x);
  if (drift > 0.07) {
    return {
      id: 'curl_elbow_drift',
      text: 'Pin elbows to your sides',
      priority: PRIORITY_POSTURE,
    };
  }
  return null;
}

/**
 * Shoulder press back lean: the torso (shoulder→hip) should stay within
 * 12° of vertical while pressing overhead.
 */
function checkPressBackLean(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
): TechniqueCue | null {
  const shoulder = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_SHOULDER, MediaPipeLandmarkIndex.RIGHT_SHOULDER, side));
  const hip = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_HIP, MediaPipeLandmarkIndex.RIGHT_HIP, side));
  if (!shoulder || !hip) {
    return null;
  }

  if (verticalDeviation(shoulder, hip, aspect) > 12) {
    return {
      id: 'press_back_lean',
      text: 'Brace your core — stop leaning back',
      priority: PRIORITY_POSTURE,
    };
  }
  return null;
}

/**
 * Lunge torso upright: the torso (shoulder→hip) should stay within 15°
 * of vertical.
 */
function checkLungeTorsoUpright(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
): TechniqueCue | null {
  const shoulder = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_SHOULDER, MediaPipeLandmarkIndex.RIGHT_SHOULDER, side));
  const hip = lm(landmarks, sideIndex(MediaPipeLandmarkIndex.LEFT_HIP, MediaPipeLandmarkIndex.RIGHT_HIP, side));
  if (!shoulder || !hip) {
    return null;
  }

  if (verticalDeviation(shoulder, hip, aspect) > 15) {
    return {
      id: 'lunge_torso_upright',
      text: 'Stay upright — don\u2019t lean forward',
      priority: PRIORITY_POSTURE,
    };
  }
  return null;
}

/** Registry of per-exercise posture checks, keyed by `PostureCheckKey`. */
const POSTURE_CHECKS: Record<PostureCheckKey, PostureCheck> = {
  squat_torso_lean: checkSquatTorsoLean,
  pushup_hip: checkPushupHip,
  curl_elbow_drift: checkCurlElbowDrift,
  press_back_lean: checkPressBackLean,
  lunge_torso_upright: checkLungeTorsoUpright,
};

// ---------------------------------------------------------------------------
// Cue priority
// ---------------------------------------------------------------------------

/**
 * Select the single highest-priority non-null cue.
 *
 * Convention: the LOWEST `priority` number is the MOST important
 * (visibility = 1, depth = 2, posture = 3). Ties are broken by array
 * order — the earliest cue in the input wins. Returns null when every
 * entry is null (or the input is empty).
 */
export function prioritizeCues(
  cues: (TechniqueCue | null)[],
): TechniqueCue | null {
  let best: TechniqueCue | null = null;
  for (const cue of cues) {
    if (cue === null) {
      continue;
    }
    if (best === null || cue.priority < best.priority) {
      best = cue;
    }
  }
  return best;
}
