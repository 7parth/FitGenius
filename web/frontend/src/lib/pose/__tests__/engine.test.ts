/**
 * Tests for the `RepEngine` state machine.
 *
 * Two suites:
 *
 * 1. Unit tests (Task 7): rep counting with hysteresis, visibility
 *    gating with frozen state, malformed-input safety, reset semantics,
 *    snapshot defaults, and the form-score model.
 *
 * 2. Sequence suite (Task 9, fixtures.ts): synthetic landmark sequences
 *    per Requirements 8.1–8.6 — full reps for all five exercises, partial
 *    reps, hysteresis jitter, hidden-landmark pause, side switching, and
 *    determinism replay.
 */
import { describe, expect, it } from 'vitest';
import { RepEngine, type RepFrameInput, type RepFrameOutput } from '../engine';
import { EXERCISE_CONFIG, type PoseModelKey } from '../config';
import type { Landmark } from '../landmarks';
import {
  DEFAULT_ASPECT,
  angleSweep,
  fullRepSequence,
  hiddenPauseSequence,
  jitterSequence,
  makeJointAngleFrame,
  mixedSequence,
  partialRepSequence,
  sideSwitchSequence,
} from './fixtures';

const ALL_KEYS: PoseModelKey[] = [
  'squat',
  'push_up',
  'bicep_curl',
  'shoulder_press',
  'lunge',
];

function run(engine: RepEngine, frames: RepFrameInput[]): RepFrameOutput[] {
  return frames.map((f) => engine.process(f));
}

function last<T>(xs: T[]): T {
  return xs[xs.length - 1];
}

// ---------------------------------------------------------------------------
// Task 7 unit tests (squat-local helper)
// ---------------------------------------------------------------------------

/** Build a full 33-landmark squat frame whose left knee angle ≈ angleDeg. */
function squatFrame(angleDeg: number, visibility = 0.9): Landmark[] {
  const lm = (x: number, y: number): Landmark => ({
    x,
    y,
    z: 0,
    visibility,
  });
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => lm(0.5, 0.5));

  // Knee at center; hip and ankle placed so the interior angle at the
  // knee equals angleDeg: arms at (90° + θ/2) and (90° − θ/2) from the
  // x-axis, aspect = 1 so no scaling distortion.
  const kx = 0.5;
  const ky = 0.5;
  const half = (angleDeg * Math.PI) / 360; // θ/2 in radians
  const dx = 0.1 * Math.sin(half);
  const dy = 0.1 * Math.cos(half);

  const setSide = (hip: number, knee: number, ankle: number, sign: number) => {
    landmarks[knee] = lm(kx, ky);
    landmarks[hip] = lm(kx - sign * dx, ky + dy);
    landmarks[ankle] = lm(kx + sign * dx, ky + dy);
  };
  setSide(23, 25, 27, 1); // left
  setSide(24, 26, 28, -1); // right

  // Torso: shoulders directly above hips (no lean violation).
  landmarks[11] = lm(kx - dx, ky + dy - 0.2);
  landmarks[12] = lm(kx + dx, ky + dy - 0.2);
  return landmarks;
}

/** A frame stream: stand at 170°, descend to depth, return. */
function repSequence(depthDeg: number, reps: number): RepFrameInput[] {
  const frames: RepFrameInput[] = [];
  const push = (angle: number, n: number, visibility?: number) => {
    for (let i = 0; i < n; i++) {
      frames.push({
        landmarks: squatFrame(angle, visibility),
        aspect: 1,
      });
    }
  };
  push(170, 15); // settle standing
  for (let r = 0; r < reps; r++) {
    // descend
    for (const a of [150, 130, 110, depthDeg]) push(a, 4);
    push(depthDeg, 10); // hold bottom so EMA converges
    // ascend
    for (const a of [130, 150, 170]) push(a, 4);
    push(170, 10); // hold top
  }
  return frames;
}

describe('RepEngine (unit)', () => {
  const config = EXERCISE_CONFIG.squat;

  it('counts 3 clean full-depth reps', () => {
    const engine = new RepEngine(config);
    const outputs = run(engine, repSequence(85, 3));
    expect(last(outputs).repCount).toBe(3);
    expect(last(outputs).tracking).toBe(true);
  });

  it('holds count at zero while angle stays above the down threshold', () => {
    const engine = new RepEngine(config);
    const frames = Array.from({ length: 30 }, () => ({
      landmarks: squatFrame(160),
      aspect: 1,
    }));
    const outputs = run(engine, frames);
    expect(last(outputs).repCount).toBe(0);
  });

  it('does not count partial reps that never reach the target zone', () => {
    const engine = new RepEngine(config);
    // Descends only to 125 — never reaches downAngle + hysteresis (110).
    const outputs = run(engine, repSequence(125, 3));
    expect(last(outputs).repCount).toBe(0);
  });

  it('freezes state and emits the visibility cue when landmarks are hidden', () => {
    const engine = new RepEngine(config);
    const outputs = run(engine, repSequence(85, 1));
    const repsBefore = last(outputs).repCount;
    expect(repsBefore).toBe(1);

    const hidden = run(
      engine,
      Array.from({ length: 20 }, () => ({
        landmarks: squatFrame(85, 0.1),
        aspect: 1,
      })),
    );
    for (const o of hidden) {
      expect(o.tracking).toBe(false);
      expect(o.cue).not.toBeNull();
      expect(o.cue!.priority).toBe(1);
      expect(o.cue!.text).toBe('Step back until your full body is visible');
      // State frozen: no new reps while hidden, even at target depth.
      expect(o.repCount).toBe(repsBefore);
    }

    // Resumes counting on restored visibility.
    const resumed = run(engine, repSequence(85, 1));
    expect(last(resumed).repCount).toBe(2);
  });

  it('never throws on malformed input', () => {
    const engine = new RepEngine(config);
    expect(() => engine.process({} as any)).not.toThrow();
    expect(() => engine.process({ landmarks: null } as any)).not.toThrow();
    const short = engine.process({ landmarks: squatFrame(85).slice(0, 10), aspect: 1 });
    expect(short.tracking).toBe(false);
  });

  it('scores full-depth clean reps at 100 and shallow reps lower', () => {
    const deep = new RepEngine(config);
    const deepOut = run(deep, repSequence(85, 1));
    expect(last(deepOut).formScore).toBe(100);

    // Bottom out around 130 (target 100, up 155): depth penalty applies.
    const shallow = new RepEngine(config);
    // Drive one full rep with min angle ~130: need to enter target, which
    // requires angle ≤ 110 — use a 105 dip held briefly, so minAngle
    // settles near 115 after EMA, above the 100 target.
    const frames: RepFrameInput[] = [];
    const push = (angle: number, n: number) => {
      for (let i = 0; i < n; i++) {
        frames.push({ landmarks: squatFrame(angle), aspect: 1 });
      }
    };
    push(170, 15);
    push(130, 6);
    push(105, 8);
    push(130, 6);
    push(170, 15);
    const shallowOut = run(shallow, frames);
    expect(last(shallowOut).repCount).toBe(1);
    expect(last(shallowOut).formScore).toBeLessThan(100);
    expect(last(shallowOut).formScore).toBeGreaterThan(0);
  });

  it('shows formScore 100 before the first rep', () => {
    const engine = new RepEngine(config);
    const out = engine.process({ landmarks: squatFrame(170), aspect: 1 });
    expect(out.formScore).toBe(100);
  });

  it('reset() clears count, side, and phase state', () => {
    const engine = new RepEngine(config);
    run(engine, repSequence(85, 2));
    expect(engine.snapshot().repCount).toBe(2);
    engine.reset();
    expect(engine.snapshot()).toEqual({
      repCount: 0,
      angle: null,
      formScore: 100,
      cue: null,
      side: null,
      tracking: false,
    });
  });

  it('snapshot() is safe before any process() call', () => {
    const engine = new RepEngine(config);
    expect(engine.snapshot().repCount).toBe(0);
    expect(engine.snapshot().tracking).toBe(false);
  });

  it('is deterministic: replaying a sequence yields identical outputs', () => {
    const frames = repSequence(85, 3);
    const a = run(new RepEngine(config), frames);
    const b = run(new RepEngine(config), frames);
    expect(a.length).toBe(b.length);
    for (let i = 0; i < a.length; i++) {
      expect(a[i]).toEqual(b[i]);
    }
  });

  it('reports the tracked side and a live angle while tracking', () => {
    const engine = new RepEngine(config);
    const out = engine.process({ landmarks: squatFrame(150), aspect: 1 });
    expect(out.side).toBe('left');
    expect(out.angle).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Task 9 sequence suite (Requirements 8.1–8.6)
// ---------------------------------------------------------------------------

describe('RepEngine (fixture sequences)', () => {
  /**
   * Requirement 8.1 — full-rep sequence per exercise: three clean
   * rest → target → rest cycles must count exactly three reps for
   * every pose-supported exercise.
   */
  it.each(ALL_KEYS)('counts 3 full reps for %s', (key) => {
    const engine = new RepEngine(EXERCISE_CONFIG[key]);
    const outputs = run(engine, fullRepSequence(key, 3));
    expect(last(outputs).repCount).toBe(3);
    expect(last(outputs).tracking).toBe(true);
  });

  /**
   * Requirement 8.2 — partial reps: sweeping only halfway between
   * upAngle and downAngle never crosses the entry threshold, so the
   * count must stay at zero.
   */
  it.each(ALL_KEYS)('counts 0 partial reps for %s', (key) => {
    const engine = new RepEngine(EXERCISE_CONFIG[key]);
    const outputs = run(engine, partialRepSequence(key, 2));
    expect(last(outputs).repCount).toBe(0);
  });

  /**
   * Requirement 8.3 — hysteresis jitter: 20 frames oscillating ±5°
   * around downAngle + hysteresisDeg must not count any rep, and
   * returning to the top afterwards closes at most one — no double
   * counting. A subsequent clean rep adds exactly one more.
   */
  it.each(ALL_KEYS)('does not double-count jitter around the entry threshold for %s', (key) => {
    const config = EXERCISE_CONFIG[key];
    const engine = new RepEngine(config);

    const jitter = run(engine, jitterSequence(key, 20));
    expect(last(jitter).repCount).toBe(0);

    // Climb out of the hysteresis band to the rest position.
    const center = config.downAngle + config.hysteresisDeg;
    const top = Math.min(178, config.upAngle + 12);
    const climb: RepFrameInput[] = [];
    for (const a of angleSweep(center, top, 10)) {
      climb.push(makeJointAngleFrame(key, a, DEFAULT_ASPECT));
    }
    for (let i = 0; i < 6; i++) {
      climb.push(makeJointAngleFrame(key, top, DEFAULT_ASPECT));
    }
    const afterClimb = run(engine, climb);
    const closed = last(afterClimb).repCount;
    expect(closed).toBeLessThanOrEqual(1); // at most one target entry closed

    // One clean full rep afterwards adds exactly one.
    const afterRep = run(engine, fullRepSequence(key, 1));
    expect(last(afterRep).repCount).toBe(closed + 1);
  });

  /**
   * Requirement 8.4 — hidden landmarks: 15 occluded frames inserted
   * mid-cycle freeze the phase (tracking false, count unchanged);
   * completing the cycle afterwards closes exactly one rep.
   */
  it.each(ALL_KEYS)('pauses counting while landmarks are hidden for %s', (key) => {
    const engine = new RepEngine(EXERCISE_CONFIG[key]);
    const frames = hiddenPauseSequence(key, 15);

    // Locate the hidden block and verify the pause in isolation.
    const beforeHidden = frames.findIndex(
      (f) => f.landmarks[25].visibility === 0.1 || f.landmarks[13].visibility === 0.1,
    );
    expect(beforeHidden).toBeGreaterThan(0);

    const outputs = run(engine, frames);

    let hiddenSeen = 0;
    for (const o of outputs) {
      if (!o.tracking) {
        hiddenSeen += 1;
        expect(o.repCount).toBe(0);
        expect(o.cue).not.toBeNull();
        expect(o.cue!.text).toBe('Step back until your full body is visible');
      }
    }
    expect(hiddenSeen).toBe(15);

    // The completed cycle closes exactly one rep — not zero (resume
    // works) and not two (no double count across the pause).
    expect(last(outputs).repCount).toBe(1);
  });

  /**
   * Requirement 8.5 — side switching (bicep curl): two left-visible
   * reps followed by two right-visible reps must accumulate across the
   * switch, tracking whichever side is visible.
   */
  it('continues counting across a left→right side switch for bicep_curl', () => {
    const key: PoseModelKey = 'bicep_curl';
    const engine = new RepEngine(EXERCISE_CONFIG[key]);
    const frames = sideSwitchSequence(key, 2);

    const leftFrames = frames.slice(0, frames.length / 2);
    const rightFrames = frames.slice(frames.length / 2);

    const leftOut = run(engine, leftFrames);
    expect(last(leftOut).repCount).toBe(2);
    expect(last(leftOut).side).toBe('left');

    const rightOut = run(engine, rightFrames);
    // The engine follows the newly visible side immediately.
    for (const o of rightOut) {
      expect(o.side).toBe('right');
      expect(o.tracking).toBe(true);
    }
    // Total = both phases' reps combined (2 + 2).
    expect(last(rightOut).repCount).toBe(4);
  });

  /**
   * Requirement 8.6 — determinism: replaying an identical mixed
   * sequence (full rep, partial sweep, jitter, hidden pause, full rep)
   * into two fresh engines produces identical `RepFrameOutput` values
   * frame by frame — rep count, angle, form score, cue, side, tracking.
   */
  it('produces identical outputs when an identical mixed sequence is replayed', () => {
    const frames = mixedSequence('squat');
    expect(frames.length).toBeGreaterThan(40);

    const a = run(new RepEngine(EXERCISE_CONFIG.squat), frames);
    const b = run(new RepEngine(EXERCISE_CONFIG.squat), frames);

    expect(a.length).toBe(b.length);
    for (let i = 0; i < a.length; i++) {
      expect(a[i]).toEqual(b[i]);
    }
    expect(last(a).repCount).toBe(last(b).repCount);
    // Sanity: the mixed sequence closes at least one full rep.
    expect(last(a).repCount).toBeGreaterThanOrEqual(2);
  });
});
