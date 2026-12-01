/**
 * `RepEngine` — the pure rep-counting state machine.
 *
 * Consumes `RepFrameInput { landmarks, aspect }` per frame and emits
 * `RepFrameOutput { repCount, angle, formScore, cue, side, tracking }`.
 * Reps are counted via a rest -> target -> closing -> rest phase machine
 * driven by the smoothed primary joint angle and distinct entry/exit
 * thresholds (hysteresis), with visibility gating that pauses counting
 * while required landmarks are hidden. `reset()` clears count, phase,
 * smoothing, and side state.
 *
 * formScore model (0–100, computed when a rep closes):
 *   score = 100 − depthPenalty − posturePenalty
 *   - depthPenalty: up to 40 points, proportional to how far above the
 *     configured `targetDepthDeg` the deepest angle of the rep (minAngle)
 *     ended up, scaled over the gap between target depth and upAngle.
 *   - posturePenalty: 10 points per distinct posture violation observed
 *     at any frame during the rep's target phase.
 * The live formScore shown between reps is the most recent closed rep's
 * score, or 100 (perfect so far) before the first rep. `reset()` seeds
 * `lastOutput` with formScore 100 for the same reason.
 *
 * Satisfies Requirements 4.1, 4.3–4.6, 4.8–4.9, 5.4. No React, DOM, or
 * camera dependencies; never throws on malformed input.
 */

import type { ExerciseConfig, PostureCheckKey } from './config';
import {
  MediaPipeLandmarkIndex,
  getJoints,
  resolveSide,
  perSideJoints,
  type Landmark,
} from './landmarks';
import { jointAngle, ema } from './geometry';
import {
  checkDepth,
  checkPosture,
  prioritizeCues,
  type Phase,
  type TechniqueCue,
} from './feedback';

export type { Phase } from './feedback';

// ---------------------------------------------------------------------------
// Public frame types
// ---------------------------------------------------------------------------

/** Per-frame engine input: normalized landmarks + video aspect ratio. */
export interface RepFrameInput {
  landmarks: Landmark[];
  aspect: number;
}

/** Per-frame engine output consumed by the pose page. */
export interface RepFrameOutput {
  repCount: number;
  angle: number | null;
  formScore: number;
  cue: TechniqueCue | null;
  side: 'left' | 'right' | null;
  tracking: boolean;
}

// ---------------------------------------------------------------------------
// Tuning constants
// ---------------------------------------------------------------------------

/** Frames of continuous visibility advantage before switching sides. */
const SIDE_SWITCH_FRAMES = 5;

/** Maximum depth penalty (points) subtracted from a rep's form score. */
const MAX_DEPTH_PENALTY = 40;

/** Penalty (points) per distinct posture violation during a rep. */
const POSTURE_PENALTY_PER_VIOLATION = 10;

/**
 * Posture-check landmark indices (both sides) that must be visible for
 * each posture key, so the engine can gate visibility before resolving
 * a side.
 */
const POSTURE_LANDMARKS: Record<PostureCheckKey, number[]> = {
  squat_torso_lean: [
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
    MediaPipeLandmarkIndex.LEFT_KNEE,
    MediaPipeLandmarkIndex.RIGHT_KNEE,
  ],
  pushup_hip: [
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
    MediaPipeLandmarkIndex.LEFT_KNEE,
    MediaPipeLandmarkIndex.RIGHT_KNEE,
  ],
  curl_elbow_drift: [
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    MediaPipeLandmarkIndex.LEFT_ELBOW,
    MediaPipeLandmarkIndex.RIGHT_ELBOW,
  ],
  press_back_lean: [
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
  ],
  lunge_torso_upright: [
    MediaPipeLandmarkIndex.LEFT_SHOULDER,
    MediaPipeLandmarkIndex.RIGHT_SHOULDER,
    MediaPipeLandmarkIndex.LEFT_HIP,
    MediaPipeLandmarkIndex.RIGHT_HIP,
  ],
};

/** Landmark visibility cue shown while tracking is lost (Req 4.9). */
const VISIBILITY_CUE: TechniqueCue = {
  id: 'visibility_lost',
  text: 'Step back until your full body is visible',
  priority: 1,
};

/**
 * Which body side a landmark index belongs to (MediaPipe Pose: odd-ish
 * indices 1–31 on the left, their even counterparts on the right, nose
 * center). Used to gate posture-check landmarks per side.
 */
function landmarkSide(index: number): 'left' | 'right' | 'center' {
  const LEFT = new Set([1, 2, 3, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31]);
  if (LEFT.has(index)) {
    return 'left';
  }
  return index === 0 ? 'center' : 'right';
}

// ---------------------------------------------------------------------------
// RepEngine
// ---------------------------------------------------------------------------

export class RepEngine {
  private readonly config: ExerciseConfig;

  // State machine
  private repCount = 0;
  private phase: Phase = 'rest';
  private emaState: number | null = null;
  private minAngle = Infinity;

  // Per-rep bookkeeping
  private lastRepScore = 100;
  private postureViolations: Set<string> = new Set();

  // Side tracking
  private side: 'left' | 'right' = 'left';
  private switchStreak = 0;

  private lastOutput: RepFrameOutput = {
    repCount: 0,
    angle: null,
    formScore: 100,
    cue: null,
    side: null,
    tracking: false,
  };

  constructor(config: ExerciseConfig) {
    this.config = config;
    this.reset();
  }

  /** Clear rep count, phase, smoothing, side, and per-rep state. */
  reset(): void {
    this.repCount = 0;
    this.phase = 'rest';
    this.emaState = null;
    this.minAngle = Infinity;
    this.postureViolations = new Set();
    this.switchStreak = 0;
    this.side = 'left';
    // Neutral default: formScore 100 = "perfect so far" before any rep.
    this.lastOutput = {
      repCount: 0,
      angle: null,
      formScore: 100,
      cue: null,
      side: null,
      tracking: false,
    };
  }

  /** The most recent output; safe before any `process` call. */
  snapshot(): RepFrameOutput {
    return this.lastOutput;
  }

  /**
   * Process one frame. Never throws: missing/short landmark arrays are
   * treated as a tracking loss with frozen state.
   */
  process(input: RepFrameInput): RepFrameOutput {
    const { landmarks, aspect } = input ?? {
      landmarks: undefined,
      aspect: 1,
    };

    if (!Array.isArray(landmarks) || landmarks.length < 33) {
      return this.notTracking();
    }

    // (a) Visibility gate, per side: a side is trackable when its own
    // primary joint triple AND the same-side posture-check landmarks all
    // clear `visibilityMin`. This is what makes single-side tracking
    // (Requirement 4.6) possible — the previous both-sides gate paused
    // the engine exactly when one arm/leg was occluded, i.e. the
    // scenario side selection exists for.
    const leftOk = this.sideVisible(landmarks, 'left');
    const rightOk =
      this.config.sideMode === 'either' && this.sideVisible(landmarks, 'right');
    if (!leftOk && !rightOk) {
      return this.notTracking();
    }

    // (b) Resolve side (with debounce for 'either' mode). When the
    // currently tracked side has become invisible, switch immediately;
    // otherwise require SIDE_SWITCH_FRAMES of sustained advantage.
    this.updateSide(landmarks, leftOk, rightOk);
    const triple = getJoints(this.config, this.side);
    const [pi, vi, di] = triple;
    const a = landmarks[pi];
    const b = landmarks[vi];
    const c = landmarks[di];
    if (!a || !b || !c) {
      return this.notTracking();
    }

    // (c) Raw angle + EMA smoothing.
    const raw = jointAngle(a, b, c, aspect);
    const smoothed = ema(raw, this.emaState, this.config.smoothingAlpha);
    this.emaState = smoothed;

    // (d) Posture observation while in target phase.
    if (this.phase === 'target') {
      const postureCue = checkPosture(landmarks, this.config, this.side, aspect);
      if (postureCue) {
        this.postureViolations.add(postureCue.id);
      }
    }

    this.driveState(smoothed);

    // (e) Cues: depth (target phase) + posture, resolved by priority.
    const depthCue = checkDepth(smoothed, this.config, this.phase);
    const postureCue =
      this.phase === 'rest'
        ? null
        : checkPosture(landmarks, this.config, this.side, aspect);
    const cue = prioritizeCues([depthCue, postureCue]);

    const output: RepFrameOutput = {
      repCount: this.repCount,
      angle: Math.round(smoothed * 10) / 10,
      formScore: this.lastRepScore,
      cue,
      side: this.side,
      tracking: true,
    };
    this.lastOutput = output;
    return output;
  }

  // -- internals -----------------------------------------------------------

  /**
   * Advance the rest → target → closing → rest state machine on the
   * smoothed angle, counting the rep on close.
   */
  private driveState(smoothed: number): void {
    const { downAngle, upAngle, hysteresisDeg } = this.config;

    switch (this.phase) {
      case 'rest':
        if (smoothed <= downAngle + hysteresisDeg) {
          this.phase = 'target';
          this.minAngle = smoothed;
          this.postureViolations = new Set();
        }
        break;

      case 'target':
        this.minAngle = Math.min(this.minAngle, smoothed);
        if (smoothed >= upAngle - hysteresisDeg) {
          this.phase = 'closing';
        }
        break;

      case 'closing':
        // One full rest → target → closing cycle: count and score the
        // rep, then settle back to rest (angles here are still high).
        this.repCount += 1;
        this.lastRepScore = this.scoreRep();
        this.phase = 'rest';
        break;
    }
  }

  /** Compute the closed rep's form score (0–100). */
  private scoreRep(): number {
    const target = this.config.targetDepthDeg ?? this.config.downAngle;
    const range = this.config.upAngle - target;

    let depthPenalty = 0;
    if (range > 0 && this.minAngle > target) {
      const shortfall = Math.min(this.minAngle - target, range);
      depthPenalty = (shortfall / range) * MAX_DEPTH_PENALTY;
    }

    const posturePenalty =
      this.postureViolations.size * POSTURE_PENALTY_PER_VIOLATION;

    return Math.max(0, Math.min(100, Math.round(100 - depthPenalty - posturePenalty)));
  }

  /**
   * Track the better-visible side. In 'strict' mode always left. In
   * 'either' mode, switch sides only after `SIDE_SWITCH_FRAMES`
   * consecutive frames where the opposite side is more visible — unless
   * the currently tracked side has dropped below the visibility gate, in
   * which case the switch is immediate (single-side tracking, Req 4.6).
   */
  private updateSide(
    landmarks: Landmark[],
    leftOk: boolean,
    rightOk: boolean,
  ): void {
    if (this.config.sideMode === 'strict') {
      this.side = 'left';
      return;
    }
    const best = resolveSide(this.config, landmarks);
    if (best === this.side) {
      this.switchStreak = 0;
      return;
    }
    const currentOk = this.side === 'left' ? leftOk : rightOk;
    if (!currentOk) {
      // Current side occluded: follow the visible side right away.
      this.side = best;
      this.switchStreak = 0;
      return;
    }
    this.switchStreak += 1;
    if (this.switchStreak >= SIDE_SWITCH_FRAMES) {
      this.side = best;
      this.switchStreak = 0;
    }
  }

  /**
   * Whether the given side is trackable: every landmark of that side's
   * primary joint triple plus the same-side posture-check landmarks is
   * at or above `visibilityMin`.
   */
  private sideVisible(landmarks: Landmark[], side: 'left' | 'right'): boolean {
    const { left, right } = perSideJoints(this.config.primaryJoints);
    const triple = side === 'right' ? right : left;
    const need = new Set<number>(triple);
    for (const key of this.config.posture) {
      for (const i of POSTURE_LANDMARKS[key] ?? []) {
        if (landmarkSide(i) === side) {
          need.add(i);
        }
      }
    }
    for (const i of need) {
      const lm = landmarks[i];
      const v = lm && typeof lm.visibility === 'number' ? lm.visibility : 0;
      if (v < this.config.visibilityMin) {
        return false;
      }
    }
    return true;
  }

  /** Emit a tracking-lost output with frozen state. */
  private notTracking(): RepFrameOutput {
    const output: RepFrameOutput = {
      repCount: this.repCount,
      angle: this.emaState === null ? null : this.emaState,
      formScore: this.lastRepScore,
      cue: VISIBILITY_CUE,
      side: this.side,
      tracking: false,
    };
    this.lastOutput = output;
    return output;
  }
}
