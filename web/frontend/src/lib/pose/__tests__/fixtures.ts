/**
 * Synthetic landmark factories for the pose engine test suite (Task 9).
 *
 * `makeJointAngleFrame` builds a full 33-landmark frame whose primary
 * joint triple is placed analytically so that the aspect-corrected
 * interior angle at the vertex equals the requested value. Because
 * `jointAngle` in geometry.ts scales x-deltas by `aspect`, the fixture
 * pre-distorts the x coordinates by 1/aspect: an arm at corrected
 * displacement (±L·sin(θ/2), L·cos(θ/2)) is stored with
 * x = vertex.x ± L·sin(θ/2)/aspect, so any aspect yields exactly θ.
 *
 * Both sides' primary triples are always placed (mirrored around the
 * midline); `hiddenSide` drops that side's triple visibility to 0.1 for
 * side-switching sequences, and `makeHiddenFrame` hides both sides'
 * primary landmarks to simulate the body leaving frame.
 *
 * Satisfies Requirements 8.1–8.6.
 */

import { EXERCISE_CONFIG, type PoseModelKey } from '../config';
import { perSideJoints, type Landmark, type JointTriple } from '../landmarks';
import type { RepFrameInput } from '../engine';

/** Length of each joint-triple arm, in normalized units. */
const ARM = 0.12;

/** Vertex x positions for the left and right triples. */
const VERTEX_X = { left: 0.45, right: 0.55 } as const;

/** Default landmark visibility for a fully visible body. */
const VIS = 0.9;

/** Visibility used to mark a side/landmark set as occluded. */
const HIDDEN_VIS = 0.1;

function makeLandmark(x: number, y: number, visibility: number): Landmark {
  return { x, y, z: 0, visibility };
}

function baseFrame(visibility: number): Landmark[] {
  return Array.from({ length: 33 }, () => makeLandmark(0.5, 0.5, visibility));
}

/**
 * Place a joint triple so the aspect-corrected interior angle at the
 * vertex equals `angleDeg`. Both arms point downward from the vertex,
 * spread symmetrically: proximal at (vx − ARM·sin(θ/2)/aspect,
 * vy + ARM·cos(θ/2)), distal mirrored to +x.
 */
function placeTriple(
  landmarks: Landmark[],
  triple: JointTriple,
  angleDeg: number,
  aspect: number,
  vertexX: number,
): void {
  const half = (angleDeg * Math.PI) / 360; // θ/2 in radians
  const sx = (ARM * Math.sin(half)) / aspect; // pre-distorted by 1/aspect
  const sy = ARM * Math.cos(half);
  const vy = 0.5;
  const vis = (landmarks[triple[1]] as Landmark).visibility ?? VIS;

  const [proximal, vertex, distal] = triple;
  landmarks[vertex] = makeLandmark(vertexX, vy, vis);
  landmarks[proximal] = makeLandmark(vertexX - sx, vy + sy, vis);
  landmarks[distal] = makeLandmark(vertexX + sx, vy + sy, vis);
}

/**
 * A full 33-landmark `RepFrameInput` whose primary joint angle is
 * `angleDeg` after the engine's aspect correction.
 *
 * @param key          exercise whose primary joint triple is placed
 * @param angleDeg     target interior angle at the vertex (0–180)
 * @param aspect       videoWidth / videoHeight of the synthetic stream
 * @param visibility   visibility for all landmarks (default 0.9)
 * @param hiddenSide   when set, that side's primary triple is dropped to
 *                     0.1 visibility (single-side / side-switch tests)
 */
export function makeJointAngleFrame(
  key: PoseModelKey,
  angleDeg: number,
  aspect: number,
  visibility: number = VIS,
  hiddenSide?: 'left' | 'right',
): RepFrameInput {
  const config = EXERCISE_CONFIG[key];
  const landmarks = baseFrame(visibility);
  const { left, right } = perSideJoints(config.primaryJoints);

  placeTriple(landmarks, left, angleDeg, aspect, VERTEX_X.left);
  placeTriple(landmarks, right, angleDeg, aspect, VERTEX_X.right);

  if (hiddenSide === 'left') {
    for (const i of left) landmarks[i] = { ...landmarks[i], visibility: HIDDEN_VIS };
  } else if (hiddenSide === 'right') {
    for (const i of right) landmarks[i] = { ...landmarks[i], visibility: HIDDEN_VIS };
  }

  return { landmarks, aspect };
}

/**
 * A frame whose primary landmarks (both sides) are occluded — the engine
 * must pause (tracking false, state frozen). Geometry is still placed at
 * `angleDeg` so the pause is attributable purely to visibility.
 */
export function makeHiddenFrame(
  key: PoseModelKey,
  aspect: number,
  angleDeg: number = 120,
): RepFrameInput {
  const config = EXERCISE_CONFIG[key];
  const frame = makeJointAngleFrame(key, angleDeg, aspect);
  const { left, right } = perSideJoints(config.primaryJoints);
  for (const i of [...left, ...right]) {
    frame.landmarks[i] = { ...frame.landmarks[i], visibility: HIDDEN_VIS };
  }
  return frame;
}

// ---------------------------------------------------------------------------
// Angle sweeps and sequence builders
// ---------------------------------------------------------------------------

/** Inclusive linear interpolation from `from` to `to` in `steps` frames. */
export function angleSweep(from: number, to: number, steps: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    out.push(from + ((to - from) * i) / steps);
  }
  return out;
}

/** Default video aspect for all sequences (16:9 landscape). */
export const DEFAULT_ASPECT = 16 / 9;

/** Top-of-movement angle: comfortably past the exit threshold. */
function topAngle(key: PoseModelKey): number {
  return Math.min(178, EXERCISE_CONFIG[key].upAngle + 12);
}

/** Bottom-of-movement angle: comfortably past the entry threshold. */
function bottomAngle(key: PoseModelKey): number {
  return Math.max(10, EXERCISE_CONFIG[key].downAngle - 15);
}

/** Midpoint between upAngle and downAngle (partial-rep target). */
function halfAngle(key: PoseModelKey): number {
  const c = EXERCISE_CONFIG[key];
  return (c.upAngle + c.downAngle) / 2;
}

type PushFn = (angleDeg: number, n?: number) => void;

function sequencer(key: PoseModelKey, aspect: number, hiddenSide?: 'left' | 'right') {
  const frames: RepFrameInput[] = [];
  const push: PushFn = (angleDeg, n = 1) => {
    for (let i = 0; i < n; i += 1) {
      frames.push(makeJointAngleFrame(key, angleDeg, aspect, VIS, hiddenSide));
    }
  };
  return { frames, push };
}

/**
 * `reps` clean rest → target → rest cycles: settle at the top, then per
 * rep sweep down past the entry threshold, hold, sweep back up past the
 * exit threshold, and hold. EMA lag is covered by the sweeps + holds.
 */
export function fullRepSequence(
  key: PoseModelKey,
  reps: number,
  aspect: number = DEFAULT_ASPECT,
  hiddenSide?: 'left' | 'right',
): RepFrameInput[] {
  const top = topAngle(key);
  const bottom = bottomAngle(key);
  const { frames, push } = sequencer(key, aspect, hiddenSide);

  push(top, 8);
  for (let r = 0; r < reps; r += 1) {
    for (const a of angleSweep(top, bottom, 12)) push(a);
    push(bottom, 6);
    for (const a of angleSweep(bottom, top, 12)) push(a);
    push(top, 6);
  }
  return frames;
}

/**
 * Cycles that only reach halfway between upAngle and downAngle — never
 * crossing the entry threshold (downAngle + hysteresis), so no rep.
 */
export function partialRepSequence(
  key: PoseModelKey,
  cycles: number = 2,
  aspect: number = DEFAULT_ASPECT,
): RepFrameInput[] {
  const top = topAngle(key);
  const half = halfAngle(key);
  const { frames, push } = sequencer(key, aspect);

  push(top, 8);
  for (let c = 0; c < cycles; c += 1) {
    for (const a of angleSweep(top, half, 10)) push(a);
    push(half, 6);
    for (const a of angleSweep(half, top, 10)) push(a);
    push(top, 6);
  }
  return frames;
}

/**
 * 20 frames oscillating ±5° around `downAngle + hysteresisDeg` — the
 * hysteresis band. The angle never climbs toward the exit threshold, so
 * at most one target entry can occur and no rep may close.
 */
export function jitterSequence(
  key: PoseModelKey,
  framesCount: number = 20,
  aspect: number = DEFAULT_ASPECT,
): RepFrameInput[] {
  const c = EXERCISE_CONFIG[key];
  const center = c.downAngle + c.hysteresisDeg;
  const top = topAngle(key);
  const { frames, push } = sequencer(key, aspect);

  push(top, 8);
  for (let i = 0; i < framesCount; i += 1) {
    push(center + (i % 2 === 0 ? 5 : -5));
  }
  return frames;
}

/**
 * One full rep with 15 hidden-landmark frames inserted mid-descent: the
 * phase must freeze while hidden, and completing the cycle afterwards
 * must close exactly one rep (no double count, no lost count).
 */
export function hiddenPauseSequence(
  key: PoseModelKey,
  hiddenFrames: number = 15,
  aspect: number = DEFAULT_ASPECT,
): RepFrameInput[] {
  const c = EXERCISE_CONFIG[key];
  const top = topAngle(key);
  const bottom = bottomAngle(key);
  const mid = c.downAngle + 20; // still above the entry threshold
  const { frames, push } = sequencer(key, aspect);

  push(top, 8);
  for (const a of angleSweep(top, mid, 6)) push(a);
  for (let i = 0; i < hiddenFrames; i += 1) {
    frames.push(makeHiddenFrame(key, aspect, mid));
  }
  for (const a of angleSweep(mid, bottom, 8)) push(a);
  push(bottom, 6);
  for (const a of angleSweep(bottom, top, 12)) push(a);
  push(top, 6);
  return frames;
}

/**
 * Left-visible reps then right-visible reps for a sideMode:'either'
 * exercise: the hidden side's triple is at 0.1 visibility each phase, so
 * the engine must track the visible side and carry the count across the
 * switch.
 */
export function sideSwitchSequence(
  key: PoseModelKey,
  repsPerSide: number = 2,
  aspect: number = DEFAULT_ASPECT,
): RepFrameInput[] {
  return [
    ...fullRepSequence(key, repsPerSide, aspect, 'right'), // left visible
    ...fullRepSequence(key, repsPerSide, aspect, 'left'), // right visible
  ];
}

/**
 * A deliberately messy mixed sequence for determinism replay: full rep,
 * partial sweep, jitter, hidden pause, then another full rep.
 */
export function mixedSequence(
  key: PoseModelKey,
  aspect: number = DEFAULT_ASPECT,
): RepFrameInput[] {
  return [
    ...fullRepSequence(key, 1, aspect),
    ...partialRepSequence(key, 1, aspect),
    ...jitterSequence(key, 10, aspect),
    ...hiddenPauseSequence(key, 8, aspect),
    ...fullRepSequence(key, 1, aspect),
  ];
}
