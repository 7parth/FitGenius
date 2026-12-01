/**
 * Aspect-corrected geometric primitives for pose analysis.
 */
import type { Landmark } from './landmarks';

/**
 * Compute the interior joint angle at landmark `b`, in degrees (0–180).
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

  const angleA = Math.atan2(ay, ax);
  const angleC = Math.atan2(cy, cx);

  let diff = Math.abs(angleA - angleC);
  if (diff > Math.PI) {
    diff = 2 * Math.PI - diff;
  }

  const deg = (diff * 180) / Math.PI;
  return Math.min(180, Math.max(0, deg));
}

/**
 * Standard exponential moving average.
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
 * Velocity-responsive EMA: damps small jitter at rest (`minAlpha`) while
 * raising `alpha` up to `maxAlpha` during rapid angular transitions so the
 * peak/bottom of fast reps is not flattened.
 */
export function adaptiveEma(
  value: number,
  state: number | null,
  minAlpha: number = 0.45,
  maxAlpha: number = 0.88,
  fastDeltaDeg: number = 12,
): number {
  if (state === null) {
    return value;
  }
  const delta = Math.abs(value - state);
  const t = Math.min(1, Math.max(0, (delta - 2) / Math.max(1, fastDeltaDeg - 2)));
  const alpha = minAlpha + t * (maxAlpha - minAlpha);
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

  const rad = Math.atan2(Math.abs(dx), Math.abs(dy));
  const deg = (rad * 180) / Math.PI;
  return Math.min(90, Math.max(0, deg));
}

/**
 * Mean `visibility` of the given landmark indices.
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
