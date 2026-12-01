/**
 * MediaPipe Pose landmark index constants, shared landmark types,
 * visibility descriptors, and side-resolution helpers.
 */

import type { ExerciseConfig, JointTriple, PrimaryJoints } from './config';

export type { JointTriple } from './config';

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

const MIRROR: readonly number[] = [
  0,
  4, 5, 6,
  1, 2, 3,
  8, 7,
  10, 9,
  12, 11,
  14, 13,
  16, 15,
  18, 17,
  20, 19,
  22, 21,
  24, 23,
  26, 25,
  28, 27,
  30, 29,
  32, 31,
];

export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

const BODY_PART_NAMES: Record<number, string> = {
  11: 'shoulders',
  12: 'shoulders',
  13: 'elbows',
  14: 'elbows',
  15: 'wrists',
  16: 'wrists',
  23: 'hips',
  24: 'hips',
  25: 'knees',
  26: 'knees',
  27: 'ankles',
  28: 'ankles',
};

export const LANDMARK_SHORT_LABELS: Record<number, string> = {
  11: 'L shoulder',
  12: 'R shoulder',
  13: 'L elbow',
  14: 'R elbow',
  15: 'L wrist',
  16: 'R wrist',
  23: 'L hip',
  24: 'R hip',
  25: 'L knee',
  26: 'R knee',
  27: 'L ankle',
  28: 'R ankle',
};

export function landmarkVisibility(lm: Landmark | undefined): number {
  return lm && typeof lm.visibility === 'number' ? lm.visibility : 0;
}

/**
 * Format a concise human reason listing which landmarks are below `visibilityMin`,
 * e.g. "ankles not visible" or "hips and knees not visible".
 */
export function describeMissingLandmarks(
  landmarks: Landmark[],
  indices: readonly number[],
  visibilityMin: number,
): string | null {
  const missingParts: string[] = [];
  const seen = new Set<string>();
  for (const idx of indices) {
    const lm = landmarks[idx];
    const vis = lm && typeof lm.x === 'number' ? landmarkVisibility(lm) : 0;
    if (vis < visibilityMin) {
      const part = BODY_PART_NAMES[idx] ?? `landmark ${idx}`;
      if (!seen.has(part)) {
        seen.add(part);
        missingParts.push(part);
      }
    }
  }
  if (missingParts.length === 0) return null;
  if (missingParts.length === 1) return `${missingParts[0]} not visible`;
  if (missingParts.length === 2) return `${missingParts[0]} and ${missingParts[1]} not visible`;
  return `${missingParts.slice(0, -1).join(', ')}, and ${missingParts[missingParts.length - 1]} not visible`;
}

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

export function perSideJoints(joints: PrimaryJoints): {
  left: JointTriple;
  right: JointTriple;
} {
  if (isPerSide(joints)) {
    return joints;
  }
  return { left: joints, right: mirrorTriple(joints) };
}

export function getJoints(
  config: ExerciseConfig,
  side: 'left' | 'right',
): JointTriple {
  const { left, right } = perSideJoints(config.primaryJoints);
  return side === 'right' ? right : left;
}
