/**
 * Technique feedback: range-of-motion checks, posture checks with visibility
 * validation, cue prioritization, and tri-state form status evaluation.
 */

import type { ExerciseConfig, PostureCheckKey } from './config';
import {
  MediaPipeLandmarkIndex,
  describeMissingLandmarks,
  landmarkVisibility,
  type Landmark,
} from './landmarks';
import { jointAngle, verticalDeviation } from './geometry';

export type Phase = 'rest' | 'target' | 'closing';

export type FormStatus = 'GOOD' | 'FIX' | 'CANT_CHECK';

export interface TechniqueCue {
  id: string;
  text: string;
  priority: number;
}

export interface PostureEvaluation {
  cue: TechniqueCue | null;
  cantCheckReason: string | null;
}

export interface DepthEvaluation {
  cue: TechniqueCue | null;
  cantCheckReason: string | null;
}

const PRIORITY_DEPTH = 2;
const PRIORITY_POSTURE = 3;

export const DEPTH_CUE_TEXT: Record<ExerciseConfig['key'], string> = {
  squat: 'Squat deeper — aim for thighs parallel',
  push_up: 'Go lower — chest toward the floor',
  bicep_curl: 'Curl higher — full range of motion',
  shoulder_press: 'Press higher — full lockout',
  lunge: 'Lunge deeper — front knee to 90°',
};

/**
 * Evaluate live depth against the strict good-form target during `target` phase.
 * For shoulder press, checks overhead lockout (`targetUpDeg`); for flexion
 * exercises, checks bottom depth (`targetDepthDeg`).
 */
export function checkDepth(
  smoothedAngle: number,
  config: ExerciseConfig,
  phase: Phase,
  goodDownOverride?: number,
  goodUpOverride?: number,
): TechniqueCue | null {
  if (phase !== 'target' && !(config.key === 'shoulder_press' && phase === 'closing')) {
    return null;
  }

  if (config.key === 'shoulder_press') {
    const targetUp = goodUpOverride ?? config.targetUpDeg ?? config.upAngle;
    if (smoothedAngle >= targetUp) {
      return null;
    }
    return {
      id: 'depth_shoulder_press',
      text: DEPTH_CUE_TEXT.shoulder_press,
      priority: PRIORITY_DEPTH,
    };
  }

  const target = goodDownOverride ?? config.targetDepthDeg ?? config.downAngle;
  if (smoothedAngle <= target) {
    return null;
  }

  return {
    id: `depth_${config.key}`,
    text: DEPTH_CUE_TEXT[config.key],
    priority: PRIORITY_DEPTH,
  };
}

/**
 * Grade a completed rep's achieved min/max angles against the strict good-form
 * targets. Separate from the lenient rep-counting thresholds.
 */
export function gradeRepRange(
  repMinAngle: number,
  repMaxAngle: number,
  config: ExerciseConfig,
  goodDownOverride?: number,
  goodUpOverride?: number,
): TechniqueCue | null {
  const strictDown = goodDownOverride ?? config.targetDepthDeg ?? config.downAngle;
  if (config.key === 'shoulder_press') {
    const strictUp = goodUpOverride ?? config.targetUpDeg ?? config.upAngle;
    if (repMaxAngle < strictUp) {
      return {
        id: 'depth_shoulder_press',
        text: DEPTH_CUE_TEXT.shoulder_press,
        priority: PRIORITY_DEPTH,
      };
    }
    if (repMinAngle > strictDown) {
      return {
        id: 'depth_shoulder_press_bottom',
        text: 'Lower arms to shoulder height between reps',
        priority: PRIORITY_DEPTH,
      };
    }
    return null;
  }

  if (repMinAngle > strictDown) {
    return {
      id: `depth_${config.key}`,
      text: DEPTH_CUE_TEXT[config.key],
      priority: PRIORITY_DEPTH,
    };
  }
  return null;
}

/**
 * Run every posture check listed in `config.posture`, returning both any
 * active violation cue AND any `cantCheckReason` if required landmarks had
 * visibility below `config.visibilityMin`.
 */
export function checkPostureWithStatus(
  landmarks: Landmark[],
  config: ExerciseConfig,
  side: 'left' | 'right',
  aspect: number,
): PostureEvaluation {
  const cues: (TechniqueCue | null)[] = [];
  let cantCheckReason: string | null = null;

  for (const check of config.posture) {
    const res = POSTURE_CHECKS[check](landmarks, side, aspect, config.visibilityMin);
    if (res.cantCheckReason && !cantCheckReason) {
      cantCheckReason = res.cantCheckReason;
    }
    cues.push(res.cue);
  }

  const cue = prioritizeCues(cues);
  return {
    cue,
    cantCheckReason: cue ? null : cantCheckReason,
  };
}

/**
 * Convenience wrapper returning only the highest-priority posture cue (or null).
 */
export function checkPosture(
  landmarks: Landmark[],
  config: ExerciseConfig,
  side: 'left' | 'right',
  aspect: number,
): TechniqueCue | null {
  return checkPostureWithStatus(landmarks, config, side, aspect).cue;
}

type PostureCheck = (
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
  visibilityMin: number,
) => PostureEvaluation;

function visibleLandmark(
  landmarks: Landmark[],
  index: number,
  visibilityMin: number,
): Landmark | null {
  const l = landmarks[index];
  if (!l || typeof l.x !== 'number' || typeof l.y !== 'number') return null;
  return landmarkVisibility(l) >= visibilityMin ? l : null;
}

function sideIndex(left: number, right: number, side: 'left' | 'right'): number {
  return side === 'left' ? left : right;
}

function checkSquatTorsoLean(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
  visibilityMin: number,
): PostureEvaluation {
  const shoulderIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    side,
  );
  const hipIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
    side,
  );
  const kneeIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_KNEE,
    MediaPipeLandmarkIndex.RIGHT_KNEE,
    side,
  );
  const shoulder = visibleLandmark(landmarks, shoulderIdx, visibilityMin);
  const hip = visibleLandmark(landmarks, hipIdx, visibilityMin);
  const knee = visibleLandmark(landmarks, kneeIdx, visibilityMin);

  if (!shoulder || !hip || !knee) {
    return {
      cue: null,
      cantCheckReason:
        describeMissingLandmarks(landmarks, [shoulderIdx, hipIdx, kneeIdx], visibilityMin) ??
        'torso landmarks not visible',
    };
  }

  const torsoDeviation = verticalDeviation(shoulder, hip, aspect);
  const femurDeviation = verticalDeviation(hip, knee, aspect);
  if (torsoDeviation - femurDeviation > 25) {
    return {
      cue: {
        id: 'squat_torso_lean',
        text: 'Chest up — reduce forward lean',
        priority: PRIORITY_POSTURE,
      },
      cantCheckReason: null,
    };
  }
  return { cue: null, cantCheckReason: null };
}

function checkPushupHip(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
  visibilityMin: number,
): PostureEvaluation {
  const shoulderIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    side,
  );
  const hipIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
    side,
  );
  const kneeIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_KNEE,
    MediaPipeLandmarkIndex.RIGHT_KNEE,
    side,
  );
  const shoulder = visibleLandmark(landmarks, shoulderIdx, visibilityMin);
  const hip = visibleLandmark(landmarks, hipIdx, visibilityMin);
  const knee = visibleLandmark(landmarks, kneeIdx, visibilityMin);

  if (!shoulder || !hip || !knee) {
    return {
      cue: null,
      cantCheckReason:
        describeMissingLandmarks(landmarks, [shoulderIdx, hipIdx, kneeIdx], visibilityMin) ??
        'hips or knees not visible',
    };
  }

  const angle = jointAngle(shoulder, hip, knee, aspect);
  if (angle < 160 || angle > 180) {
    return {
      cue: {
        id: 'pushup_hip',
        text: 'Squeeze glutes — keep hips in line',
        priority: PRIORITY_POSTURE,
      },
      cantCheckReason: null,
    };
  }
  return { cue: null, cantCheckReason: null };
}

function checkCurlElbowDrift(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
  visibilityMin: number,
): PostureEvaluation {
  const shoulderIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    side,
  );
  const elbowIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_ELBOW,
    MediaPipeLandmarkIndex.RIGHT_ELBOW,
    side,
  );
  const shoulder = visibleLandmark(landmarks, shoulderIdx, visibilityMin);
  const elbow = visibleLandmark(landmarks, elbowIdx, visibilityMin);

  if (!shoulder || !elbow) {
    return {
      cue: null,
      cantCheckReason:
        describeMissingLandmarks(landmarks, [shoulderIdx, elbowIdx], visibilityMin) ??
        'shoulder or elbow not visible',
    };
  }

  // Upper-arm vertical deviation (> 20° = elbow drifting forward/away from torso).
  // Scale-invariant across camera distance and aspect ratios.
  if (verticalDeviation(shoulder, elbow, aspect) > 20) {
    return {
      cue: {
        id: 'curl_elbow_drift',
        text: 'Pin elbows to your sides',
        priority: PRIORITY_POSTURE,
      },
      cantCheckReason: null,
    };
  }
  return { cue: null, cantCheckReason: null };
}

function checkPressBackLean(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
  visibilityMin: number,
): PostureEvaluation {
  const shoulderIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    side,
  );
  const hipIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
    side,
  );
  const shoulder = visibleLandmark(landmarks, shoulderIdx, visibilityMin);
  const hip = visibleLandmark(landmarks, hipIdx, visibilityMin);

  if (!shoulder || !hip) {
    return {
      cue: null,
      cantCheckReason:
        describeMissingLandmarks(landmarks, [shoulderIdx, hipIdx], visibilityMin) ??
        'hips or shoulders not visible',
    };
  }

  if (verticalDeviation(shoulder, hip, aspect) > 12) {
    return {
      cue: {
        id: 'press_back_lean',
        text: 'Brace your core — stop leaning back',
        priority: PRIORITY_POSTURE,
      },
      cantCheckReason: null,
    };
  }
  return { cue: null, cantCheckReason: null };
}

function checkLungeTorsoUpright(
  landmarks: Landmark[],
  side: 'left' | 'right',
  aspect: number,
  visibilityMin: number,
): PostureEvaluation {
  const shoulderIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    side,
  );
  const hipIdx = sideIndex(
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
    side,
  );
  const shoulder = visibleLandmark(landmarks, shoulderIdx, visibilityMin);
  const hip = visibleLandmark(landmarks, hipIdx, visibilityMin);

  if (!shoulder || !hip) {
    return {
      cue: null,
      cantCheckReason:
        describeMissingLandmarks(landmarks, [shoulderIdx, hipIdx], visibilityMin) ??
        'shoulders or hips not visible',
    };
  }

  if (verticalDeviation(shoulder, hip, aspect) > 15) {
    return {
      cue: {
        id: 'lunge_torso_upright',
        text: 'Stay upright — don\u2019t lean forward',
        priority: PRIORITY_POSTURE,
      },
      cantCheckReason: null,
    };
  }
  return { cue: null, cantCheckReason: null };
}

const POSTURE_CHECKS: Record<PostureCheckKey, PostureCheck> = {
  squat_torso_lean: checkSquatTorsoLean,
  pushup_hip: checkPushupHip,
  curl_elbow_drift: checkCurlElbowDrift,
  press_back_lean: checkPressBackLean,
  lunge_torso_upright: checkLungeTorsoUpright,
};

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
