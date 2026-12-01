/**
 * Unit tests for landmark constants, types, and side resolution.
 *
 * Satisfies Requirements 4.5–4.6 (side resolution from mean visibility,
 * per-side joint triples).
 */
import { describe, expect, it } from 'vitest';
import type { ExerciseConfig } from '../config';
import {
  MediaPipeLandmarkIndex as L,
  getJoints,
  mirrorTriple,
  perSideJoints,
  resolveSide,
} from '../landmarks';
import type { Landmark } from '../landmarks';

const hiddenFrame = (): Landmark[] =>
  Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.1 }));

const eitherCurl: ExerciseConfig = {
  key: 'bicep_curl',
  primaryJoints: {
    left: [L.LEFT_SHOULDER, L.LEFT_ELBOW, L.LEFT_WRIST],
    right: [L.RIGHT_SHOULDER, L.RIGHT_ELBOW, L.RIGHT_WRIST],
  },
  downAngle: 55,
  upAngle: 145,
  hysteresisDeg: 10,
  smoothingAlpha: 0.35,
  visibilityMin: 0.45,
  posture: ['curl_elbow_drift'],
  cameraAngle: 'Stand facing the camera, arms visible.',
  sideMode: 'either',
};

const strictSquat: ExerciseConfig = {
  key: 'squat',
  primaryJoints: [L.LEFT_HIP, L.LEFT_KNEE, L.LEFT_ANKLE],
  downAngle: 100,
  upAngle: 155,
  hysteresisDeg: 10,
  smoothingAlpha: 0.35,
  visibilityMin: 0.45,
  posture: ['squat_torso_lean'],
  cameraAngle: 'Stand sideways to the camera.',
  sideMode: 'strict',
};

describe('MediaPipeLandmarkIndex', () => {
  it('has 33 landmarks with correct sentinel indices', () => {
    expect(Object.keys(L).length).toBe(33);
    expect(L.NOSE).toBe(0);
    expect(L.LEFT_SHOULDER).toBe(11);
    expect(L.RIGHT_SHOULDER).toBe(12);
    expect(L.LEFT_HIP).toBe(23);
    expect(L.RIGHT_HIP).toBe(24);
    expect(L.LEFT_ANKLE).toBe(27);
    expect(L.RIGHT_FOOT_INDEX).toBe(32);
  });
});

describe('mirrorTriple', () => {
  it('maps left limb triple to right limb triple', () => {
    expect(mirrorTriple([L.LEFT_SHOULDER, L.LEFT_ELBOW, L.LEFT_WRIST])).toEqual([
      L.RIGHT_SHOULDER,
      L.RIGHT_ELBOW,
      L.RIGHT_WRIST,
    ]);
    expect(mirrorTriple([L.LEFT_HIP, L.LEFT_KNEE, L.LEFT_ANKLE])).toEqual([
      L.RIGHT_HIP,
      L.RIGHT_KNEE,
      L.RIGHT_ANKLE,
    ]);
  });
});

describe('perSideJoints / getJoints', () => {
  it('passes through per-side shapes', () => {
    const { left, right } = perSideJoints(eitherCurl.primaryJoints);
    expect(left).toEqual([11, 13, 15]);
    expect(right).toEqual([12, 14, 16]);
    expect(getJoints(eitherCurl, 'right')).toEqual([12, 14, 16]);
    expect(getJoints(eitherCurl, 'left')).toEqual([11, 13, 15]);
  });

  it('mirrors single triples onto the right side', () => {
    expect(getJoints(strictSquat, 'left')).toEqual([23, 25, 27]);
    expect(getJoints(strictSquat, 'right')).toEqual([24, 26, 28]);
  });
});

describe('resolveSide', () => {
  it("returns 'left' for strict mode regardless of visibility", () => {
    const frame = hiddenFrame();
    frame[L.LEFT_HIP].visibility = 0.1;
    frame[L.RIGHT_HIP].visibility = 0.95;
    expect(resolveSide(strictSquat, frame)).toBe('left');
  });

  it("returns the side with higher mean visibility in either mode", () => {
    const frame = hiddenFrame();
    for (const i of [L.RIGHT_SHOULDER, L.RIGHT_ELBOW, L.RIGHT_WRIST]) {
      frame[i].visibility = 0.9;
    }
    expect(resolveSide(eitherCurl, frame)).toBe('right');

    const frameLeft = hiddenFrame();
    for (const i of [L.LEFT_SHOULDER, L.LEFT_ELBOW, L.LEFT_WRIST]) {
      frameLeft[i].visibility = 0.9;
    }
    expect(resolveSide(eitherCurl, frameLeft)).toBe('left');
  });

  it("defaults to 'left' on tie or missing data", () => {
    expect(resolveSide(eitherCurl, hiddenFrame())).toBe('left');
    const tie = hiddenFrame();
    for (const i of [11, 12, 13, 14, 15, 16]) tie[i].visibility = 0.8;
    expect(resolveSide(eitherCurl, tie)).toBe('left');
  });

  it('works for single-triple either configs via mirroring', () => {
    const eitherLunge: ExerciseConfig = { ...strictSquat, key: 'lunge', sideMode: 'either' };
    const frame = hiddenFrame();
    for (const i of [L.RIGHT_HIP, L.RIGHT_KNEE, L.RIGHT_ANKLE]) {
      frame[i].visibility = 0.9;
    }
    expect(resolveSide(eitherLunge, frame)).toBe('right');
  });
});
