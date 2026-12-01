/**
 * MediaPipe Pose landmark index constants, shared landmark types, and
 * side-resolution helpers.
 *
 * Defines the 33-keypoint indices (per @mediapipe/pose POSE_LANDMARKS), the
 * `Landmark` type ({x, y, z, visibility}), and utilities to resolve the
 * tracked side ('left' | 'right') from per-side average visibility.
 *
 * Satisfies Requirements 4.5–4.6.
 */

import type { ExerciseConfig, JointTriple, PrimaryJoints } from './config';

export type { JointTriple } from './config';

/** MediaPipe Pose landmark indices, keyed by readable name (33 total). */
export const MediaPipeLandmarkIndex = {
  NOSE: 0,
  LEFT_EYE_INNER: 1,
  LEFT_EYE: 2,
  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4,
  RIGHT_EYE: 5,
  RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  MOUTH_LEFT: 9,
  MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_PINKY: 17,
  RIGHT_PINKY: 18,
  LEFT_INDEX: 19,
  RIGHT_INDEX: 20,
  LEFT_THUMB: 21,
  RIGHT_THUMB: 22,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

export type MediaPipeLandmarkName = keyof typeof MediaPipeLandmarkIndex;

/**
 * Mirrored (contralateral) landmark index for every keypoint. The nose is
 * its own mirror; every other keypoint pairs left/right.
 */
const MIRROR: readonly number[] = [
  0, // 0 nose (center)
  4, 5, 6, // 1-3 left eye -> right eye
  1, 2, 3, // 4-6 right eye -> left eye
  8, // 7 left ear
  7, // 8 right ear
  10, // 9 mouth left
  9, // 10 mouth right
  12, // 11 left shoulder
  11, // 12 right shoulder
  14, // 13 left elbow
  13, // 14 right elbow
  16, // 15 left wrist
  15, // 16 right wrist
  18, // 17 left pinky
  17, // 18 right pinky
  20, // 19 left index
  19, // 20 right index
  22, // 21 left thumb
  21, // 22 right thumb
  24, // 23 left hip
  23, // 24 right hip
  26, // 25 left knee
  25, // 26 right knee
  28, // 27 left ankle
  27, // 28 right ankle
  30, // 29 left heel
  29, // 30 right heel
  32, // 31 left foot index
  31, // 32 right foot index
];

/** A single pose keypoint in normalized coordinates. */
export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

/** Mirror a joint triple onto the contralateral side. */
export function mirrorTriple(triple: JointTriple): JointTriple {
  return [
    MIRROR[triple[0]] ?? triple[0],
    MIRROR[triple[1]] ?? triple[1],
    MIRROR[triple[2]] ?? triple[2],
  ];
}

function isPerSide(joints: PrimaryJoints): joints is {
  left: JointTriple;
  right: JointTriple;
} {
  return !Array.isArray(joints);
}

/** Mean visibility of the given landmark indices; 0 when data is missing. */
function meanVisibility(landmarks: Landmark[], indices: readonly number[]): number {
  let sum = 0;
  let seen = 0;
  for (const index of indices) {
    const lm = landmarks[index];
    if (lm) {
      sum += lm.visibility ?? 1;
      seen += 1;
    }
  }
  return seen === 0 ? 0 : sum / seen;
}

/**
 * Resolve the side to track.
 *
 * - `sideMode: 'strict'` always returns 'left'.
 * - `sideMode: 'either'` compares the mean visibility of the left and
 *   right primary-joint triples and returns the higher; ties and missing
 *   data default to 'left'.
 *
 * For single-triple configs the tracked triple is mirrored across the
 * body's midline to obtain the opposite-side set.
 */
export function resolveSide(
  config: ExerciseConfig,
  landmarks: Landmark[],
): 'left' | 'right' {
  if (config.sideMode === 'strict') {
    return 'left';
  }

  const { left, right } = perSideJoints(config.primaryJoints);
  const leftVis = meanVisibility(landmarks, left);
  const rightVis = meanVisibility(landmarks, right);

  if (leftVis === 0 && rightVis === 0) {
    return 'left';
  }
  return rightVis > leftVis ? 'right' : 'left';
}

/**
 * Per-side joint triples for a `primaryJoints` value. Single triples are
 * treated as authored on the left side; the right triple is the mirrored
 * counterpart.
 */
export function perSideJoints(joints: PrimaryJoints): {
  left: JointTriple;
  right: JointTriple;
} {
  if (isPerSide(joints)) {
    return joints;
  }
  return { left: joints, right: mirrorTriple(joints) };
}

/**
 * The primary joint triple for the resolved side. Handles both the
 * single-triple shape (returned as-is for 'left', mirrored for 'right')
 * and the per-side-triple shape (returns that side's triple).
 */
export function getJoints(
  config: ExerciseConfig,
  side: 'left' | 'right',
): JointTriple {
  const { left, right } = perSideJoints(config.primaryJoints);
  return side === 'right' ? right : left;
}
