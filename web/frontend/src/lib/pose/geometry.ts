/**
 * Aspect-corrected geometric primitives for pose analysis.
 *
 * Contains: `jointAngle(a, b, c, aspect)` computing the interior angle at
 * landmark `b` in degrees after scaling x-deltas by the video aspect ratio,
 * `ema(value, state, alpha)` exponential smoothing,
 * `verticalDeviation(top, bottom, aspect)` for posture (verticality) checks,
 * and `meanVisibility(landmarks, indices)` visibility gating helper.
 *
 * Satisfies Requirement 4.2.
 */
import type { Landmark } from './landmarks';

/**
 * Compute the interior joint angle at landmark `b`, in degrees (0–180).
 *
 * Aspect-correction rationale: MediaPipe reports landmarks in normalized
 * coordinates, where x spans the full video width and y the full height.
 * On non-square video (e.g. 16:9), a unit of x therefore represents a
 * different physical distance than a unit of y, which distorts angles
 * unless each x coordinate is first multiplied by the video aspect ratio
 * (videoWidth / videoHeight) to map both axes onto a common scale.
 */
export function jointAngle(
  a: Landmark,
  b: Landmark,
  c: Landmark,
  aspect: number,
): number {
  const ax = (a.x - b.x) * aspect;
  const ay = a.y - b.y;
  const cx = (c.x - b.x) * aspect;
  const cy = c.y - b.y;

  // Angle of each arm measured from the positive x-axis.
  const angleA = Math.atan2(ay, ax);
  const angleC = Math.atan2(cy, cx);

  // Interior angle at b is the absolute difference between the two arm
  // directions; wrap into [0, 180].
  let diff = Math.abs(angleA - angleC);
  if (diff > Math.PI) {
    diff = 2 * Math.PI - diff;
  }

  const deg = (diff * 180) / Math.PI;
  return Math.min(180, Math.max(0, deg));
}

/**
 * Exponential moving average. On the first frame (`state === null`), the
 * value is returned unsmoothed to seed the state.
 */
export function ema(
  value: number,
  state: number | null,
  alpha: number,
): number {
  if (state === null) {
    return value;
  }
  return alpha * value + (1 - alpha) * state;
}

/**
 * Angle of the segment `top → bottom` versus the vertical axis, in degrees.
 * 0 means perfectly vertical; 90 means horizontal.
 */
export function verticalDeviation(
  top: Landmark,
  bottom: Landmark,
  aspect: number,
): number {
  const dx = (bottom.x - top.x) * aspect;
  const dy = bottom.y - top.y;

  // Angle from the vertical (y) axis: atan2 of horizontal over vertical extent.
  const rad = Math.atan2(Math.abs(dx), Math.abs(dy));
  const deg = (rad * 180) / Math.PI;
  return Math.min(90, Math.max(0, deg));
}

/**
 * Mean `visibility` of the given landmark indices. Missing landmarks or a
 * missing/undefined `visibility` field count as 0.
 */
export function meanVisibility(
  landmarks: Landmark[],
  indices: number[],
): number {
  if (indices.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const i of indices) {
    const lm = landmarks[i];
    const v = lm && typeof lm.visibility === 'number' ? lm.visibility : 0;
    sum += v;
  }
  return sum / indices.length;
}
