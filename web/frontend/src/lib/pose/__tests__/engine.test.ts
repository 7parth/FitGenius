/**
 * Tests for `RepEngine`:
 * - Standard counting, hysteresis, reset, determinism
 * - Shallow reps (rejected vs leniently counted & graded FIX)
 * - Fast reps (rapid 1–2 frame peak preserved by adaptive EMA)
 * - Brief landmark loss (< 0.5s keeps phase) vs prolonged loss (>= 0.5s resets)
 * - One hidden side (bilateral & alternating exercises) + alternating sides
 * - Every form fault with multi-frame persistence, CAN'T CHECK when occluded,
 *   per-rep results, set summary, and ROM threshold calibration
 */
import { describe, expect, it } from 'vitest';
import { RepEngine, type RepFrameInput, type RepFrameOutput } from '../engine';
import { EXERCISE_CONFIG, type PoseModelKey } from '../config';
import { MediaPipeLandmarkIndex as LM, type Landmark } from '../landmarks';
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

function squatFrame(angleDeg: number, visibility = 0.9): Landmark[] {
  const lm = (x: number, y: number, vis = visibility): Landmark => ({
    x,
    y,
    z: 0,
    visibility: vis,
  });
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => lm(0.5, 0.5));

  const kx = 0.5;
  const ky = 0.5;
  const half = (angleDeg * Math.PI) / 360;
  const dx = 0.1 * Math.sin(half);
  const dy = 0.1 * Math.cos(half);

  const setSide = (hip: number, knee: number, ankle: number, sign: number) => {
    landmarks[knee] = lm(kx, ky);
    landmarks[hip] = lm(kx - sign * dx, ky + dy);
    landmarks[ankle] = lm(kx + sign * dx, ky + dy);
  };
  setSide(23, 25, 27, 1);
  setSide(24, 26, 28, -1);

  landmarks[11] = lm(kx - dx, ky + dy - 0.2);
  landmarks[12] = lm(kx + dx, ky + dy - 0.2);
  return landmarks;
}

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
  const mid = Math.round((170 + depthDeg) / 2);
  push(170, 15);
  for (let r = 0; r < reps; r++) {
    for (const a of [150, mid, depthDeg]) push(a, 4);
    push(depthDeg, 10);
    for (const a of [mid, 150, 170]) push(a, 4);
    push(170, 10);
  }
  return frames;
}

describe('RepEngine (unit)', () => {
  const config = EXERCISE_CONFIG.squat;

  it('counts 3 clean full-depth reps and marks them GOOD', () => {
    const engine = new RepEngine(config);
    const outputs = run(engine, repSequence(85, 3));
    const final = last(outputs);
    expect(final.repCount).toBe(3);
    expect(final.tracking).toBe(true);
    expect(final.formStatus).toBe('GOOD');
    expect(final.lastRepResult?.status).toBe('GOOD');
    expect(final.setSummary.goodReps).toBe(3);
    expect(final.setSummary.faultyReps).toBe(0);
    expect(final.setSummary.mostCommonFault).toBeNull();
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

  it('rejects partial reps too shallow to count and logs the rejection reason', () => {
    const engine = new RepEngine(config);
    // Descends only to 130° — never crosses lenient entry (112 + 8 = 120°).
    const outputs = run(engine, repSequence(130, 2));
    const final = last(outputs);
    expect(final.repCount).toBe(0);
    expect(final.debug.rejectionReason).toContain('Too shallow');
  });

  it('counts a lenient shallow rep (~110°) but grades it FIX against strict target (100°)', () => {
    const engine = new RepEngine(config);
    const frames: RepFrameInput[] = [];
    const push = (angle: number, n: number) => {
      for (let i = 0; i < n; i++) {
        frames.push({ landmarks: squatFrame(angle), aspect: 1 });
      }
    };
    push(170, 10);
    for (const a of [145, 125, 112]) push(a, 3);
    push(112, 6);
    for (const a of [130, 150, 170]) push(a, 3);
    push(170, 5);

    const final = last(run(engine, frames));
    expect(final.repCount).toBe(1);
    expect(final.lastRepResult?.status).toBe('FIX');
    expect(final.lastRepResult?.faults).toContain('depth_squat');
    expect(final.lastRepResult?.cue?.text).toContain('Squat deeper');
    expect(final.formScore).toBeLessThan(100);
    expect(final.setSummary.goodReps).toBe(0);
    expect(final.setSummary.faultyReps).toBe(1);
  });

  it('counts fast reps with a brief 1–2 frame bottom without flattening the peak', () => {
    const engine = new RepEngine(config);
    const frames: RepFrameInput[] = [];
    const push = (angle: number, n = 1) => {
      for (let i = 0; i < n; i++) {
        frames.push({ landmarks: squatFrame(angle), aspect: 1 });
      }
    };
    push(168, 5);
    push(132);
    push(92);
    push(88);
    push(128);
    push(165, 3);

    const final = last(run(engine, frames));
    expect(final.repCount).toBe(1);
    expect(final.lastRepResult?.status).toBe('GOOD');
    expect(final.lastRepResult?.minAngle).toBeLessThanOrEqual(100);
  });

  it('keeps phase through brief tracking loss (< 0.5s) and resets after >= 0.5s loss', () => {
    // (a) Brief tracking loss: 350 ms mid-rep preserves phase and counts 1 rep.
    const briefEngine = new RepEngine(config);
    let t = 0;
    const step = (angle: number, vis = 0.9, dt = 50): RepFrameOutput => {
      t += dt;
      return briefEngine.process({ landmarks: squatFrame(angle, vis), aspect: 1, timestampMs: t });
    };
    for (let i = 0; i < 6; i++) step(168);
    for (const a of [140, 118, 92, 90]) step(a);
    // Lose tracking for 350 ms (7 * 50ms)
    for (let i = 0; i < 7; i++) {
      const lost = step(90, 0.1, 50);
      expect(lost.tracking).toBe(false);
      expect(lost.formStatus).toBe('CANT_CHECK');
      expect(lost.debug.phase).toBe('target');
    }
    for (const a of [130, 160, 168]) step(a);
    expect(briefEngine.snapshot().repCount).toBe(1);

    // (b) Prolonged tracking loss: >= 500 ms mid-rep resets phase and logs rejection.
    const longEngine = new RepEngine(config);
    t = 0;
    const stepLong = (angle: number, vis = 0.9, dt = 100): RepFrameOutput => {
      t += dt;
      return longEngine.process({ landmarks: squatFrame(angle, vis), aspect: 1, timestampMs: t });
    };
    for (let i = 0; i < 5; i++) stepLong(168);
    for (const a of [140, 115, 92]) stepLong(a);
    // Lose tracking for 600 ms
    let lastLost!: RepFrameOutput;
    for (let i = 0; i < 6; i++) {
      lastLost = stepLong(92, 0.1, 100);
    }
    expect(lastLost.debug.phase).toBe('rest');
    expect(lastLost.debug.rejectionReason).toContain('Tracking lost');
    for (const a of [130, 160, 168]) stepLong(a);
    expect(longEngine.snapshot().repCount).toBe(0);
  });

  it('handles one hidden side even for bilateral squat & push_up (right visible, left hidden)', () => {
    for (const key of ['squat', 'push_up'] as PoseModelKey[]) {
      const engine = new RepEngine(EXERCISE_CONFIG[key]);
      const outputs = run(engine, fullRepSequence(key, 2, DEFAULT_ASPECT, 'left'));
      expect(last(outputs).repCount).toBe(2);
      expect(last(outputs).side).toBe('right');
      expect(last(outputs).tracking).toBe(true);
    }
  });

  it('tracks alternating arms/legs separately when both sides are visible', () => {
    const engine = new RepEngine(EXERCISE_CONFIG.bicep_curl);
    const makeBilateralCurl = (leftAngle: number, rightAngle: number): RepFrameInput => {
      const f = makeJointAngleFrame('bicep_curl', 162, DEFAULT_ASPECT);
      const leftOnly = makeJointAngleFrame('bicep_curl', leftAngle, DEFAULT_ASPECT);
      const rightOnly = makeJointAngleFrame('bicep_curl', rightAngle, DEFAULT_ASPECT);
      for (const idx of [11, 13, 15]) f.landmarks[idx] = leftOnly.landmarks[idx];
      for (const idx of [12, 14, 16]) f.landmarks[idx] = rightOnly.landmarks[idx];
      return f;
    };

    const frames: RepFrameInput[] = [];
    for (let i = 0; i < 6; i++) frames.push(makeBilateralCurl(160, 160));
    // Left arm rep while right rests at 160°
    for (const a of angleSweep(160, 50, 8)) frames.push(makeBilateralCurl(a, 160));
    for (const a of angleSweep(50, 160, 8)) frames.push(makeBilateralCurl(a, 160));
    for (let i = 0; i < 4; i++) frames.push(makeBilateralCurl(160, 160));
    // Right arm rep while left rests at 160°
    for (const a of angleSweep(160, 50, 8)) frames.push(makeBilateralCurl(160, a));
    for (const a of angleSweep(50, 160, 8)) frames.push(makeBilateralCurl(160, a));
    for (let i = 0; i < 4; i++) frames.push(makeBilateralCurl(160, 160));

    const out = last(run(engine, frames));
    expect(out.repCount).toBe(2);
    expect(out.repHistory.map((r) => r.side)).toEqual(['left', 'right']);
  });

  it('never shows GOOD if required posture or ankle landmarks are hidden', () => {
    const engine = new RepEngine(EXERCISE_CONFIG.squat);
    // (a) Ankles hidden -> cannot track primary knee angle -> CANT_CHECK ("ankles not visible")
    const noAnkles = squatFrame(160, 0.9);
    noAnkles[LM.LEFT_ANKLE].visibility = 0.1;
    noAnkles[LM.RIGHT_ANKLE].visibility = 0.1;
    const resAnkles = engine.process({ landmarks: noAnkles, aspect: 1 });
    expect(resAnkles.formStatus).toBe('CANT_CHECK');
    expect(resAnkles.cantCheckReason).toContain('ankles not visible');

    // (b) Primary knee triple visible (0.9), but shoulders hidden (0.1) during rep -> NEVER GOOD
    const engine2 = new RepEngine(EXERCISE_CONFIG.squat);
    const makeNoShoulderSeq = () =>
      repSequence(85, 1).map((f) => {
        const lms = f.landmarks.map((p) => ({ ...p }));
        lms[LM.LEFT_SHOULDER].visibility = 0.1;
        lms[LM.RIGHT_SHOULDER].visibility = 0.1;
        return { ...f, landmarks: lms };
      });
    const out = last(run(engine2, makeNoShoulderSeq()));
    expect(out.repCount).toBe(1);
    expect(out.formStatus).toBe('CANT_CHECK');
    expect(out.cantCheckReason).toContain('shoulders not visible');
    expect(out.lastRepResult?.status).toBe('CANT_CHECK');
  });

  it('requires a fault to persist >= 4 frames before flagging FIX, ignoring brief 2-frame noise', () => {
    const leanFrame = (kneeAngle: number, faulty: boolean): RepFrameInput => {
      const lms = squatFrame(kneeAngle, 0.9);
      if (faulty) {
        // Place shoulders far horizontally ahead of hips (torsoDeviation ~81° vs femur ~45° -> >25°).
        lms[LM.LEFT_SHOULDER] = { x: 0.1, y: lms[LM.LEFT_HIP].y - 0.05, z: 0, visibility: 0.9 };
        lms[LM.RIGHT_SHOULDER] = { x: 0.1, y: lms[LM.RIGHT_HIP].y - 0.05, z: 0, visibility: 0.9 };
      }
      return { landmarks: lms, aspect: 1 };
    };

    // 2-frame glitch during clean rep must NOT trigger FIX
    const glitchEngine = new RepEngine(EXERCISE_CONFIG.squat);
    const glitchFrames: RepFrameInput[] = [];
    for (let i = 0; i < 6; i++) glitchFrames.push(leanFrame(168, false));
    for (const a of [140, 115, 92]) glitchFrames.push(leanFrame(a, false));
    glitchFrames.push(leanFrame(90, true));
    glitchFrames.push(leanFrame(90, true));
    for (const a of [92, 120, 150, 168]) glitchFrames.push(leanFrame(a, false));
    const glitchOut = last(run(glitchEngine, glitchFrames));
    expect(glitchOut.repCount).toBe(1);
    expect(glitchOut.lastRepResult?.status).toBe('GOOD');

    // 5 consecutive frames of fault MUST flag FIX
    const faultEngine = new RepEngine(EXERCISE_CONFIG.squat);
    const faultFrames: RepFrameInput[] = [];
    for (let i = 0; i < 6; i++) faultFrames.push(leanFrame(168, false));
    for (const a of [140, 115, 92]) faultFrames.push(leanFrame(a, false));
    for (let i = 0; i < 5; i++) faultFrames.push(leanFrame(90, true));
    for (const a of [120, 150, 168]) faultFrames.push(leanFrame(a, false));
    const faultOut = last(run(faultEngine, faultFrames));
    expect(faultOut.repCount).toBe(1);
    expect(faultOut.lastRepResult?.status).toBe('FIX');
    expect(faultOut.lastRepResult?.faults).toContain('squat_torso_lean');
  });

  it('detects each of the 5 exercise posture faults end-to-end and builds setSummary', () => {
    /** Build an upright-arm curl frame with upper arm either vertical (clean) or tilted 30° (drift). */
    const curlFrame = (elbowDeg: number, drifting: boolean): RepFrameInput => {
      const lms = makeJointAngleFrame('bicep_curl', elbowDeg, 1, 0.9, 'right').landmarks;
      const shoulder = { x: 0.45, y: 0.3, z: 0, visibility: 0.9 };
      const upperTiltRad = drifting ? (32 * Math.PI) / 180 : 0; // > 20° triggers drift
      const elbow = {
        x: shoulder.x + 0.15 * Math.sin(upperTiltRad),
        y: shoulder.y + 0.15 * Math.cos(upperTiltRad),
        z: 0,
        visibility: 0.9,
      };
      // Direction from elbow back to shoulder
      const backAngle = Math.atan2(shoulder.y - elbow.y, shoulder.x - elbow.x);
      const wristAngle = backAngle - (elbowDeg * Math.PI) / 180;
      const wrist = {
        x: elbow.x + 0.15 * Math.cos(wristAngle),
        y: elbow.y + 0.15 * Math.sin(wristAngle),
        z: 0,
        visibility: 0.9,
      };
      lms[LM.LEFT_SHOULDER] = shoulder;
      lms[LM.LEFT_ELBOW] = elbow;
      lms[LM.LEFT_WRIST] = wrist;
      return { landmarks: lms, aspect: 1 };
    };

    /** Build a clean or faulty frame for any of the 5 exercises. */
    const exerciseSeq = (key: PoseModelKey, reps: number, faulty: boolean): RepFrameInput[] => {
      if (key === 'bicep_curl') {
        const seq: RepFrameInput[] = [];
        for (let i = 0; i < 6; i++) seq.push(curlFrame(160, false));
        for (let r = 0; r < reps; r++) {
          for (const a of angleSweep(160, 50, 8)) seq.push(curlFrame(a, faulty));
          for (let i = 0; i < 4; i++) seq.push(curlFrame(50, faulty));
          for (const a of angleSweep(50, 160, 8)) seq.push(curlFrame(a, faulty));
          for (let i = 0; i < 4; i++) seq.push(curlFrame(160, false));
        }
        return seq;
      }

      return fullRepSequence(key, reps, 1, 'right').map((f) => {
        const lms = f.landmarks.map((p) => ({ ...p }));
        if (key === 'squat') {
          // Clean: shoulder straight over hip (0° torso deviation vs femur). Faulty: far forward (~84°).
          lms[LM.LEFT_SHOULDER] = faulty
            ? { x: 0.05, y: lms[LM.LEFT_HIP].y - 0.04, z: 0, visibility: 0.9 }
            : { x: lms[LM.LEFT_HIP].x, y: lms[LM.LEFT_HIP].y - 0.25, z: 0, visibility: 0.9 };
        } else if (key === 'push_up') {
          // Leave shoulder untouched so elbow angle stays intact; align or sag hip relative to shoulder.
          const sh = lms[LM.LEFT_SHOULDER];
          lms[LM.LEFT_HIP] = faulty
            ? { x: sh.x + 0.2, y: sh.y + 0.25, z: 0, visibility: 0.9 }
            : { x: sh.x + 0.2, y: sh.y, z: 0, visibility: 0.9 };
          lms[LM.LEFT_KNEE] = { x: sh.x + 0.4, y: sh.y, z: 0, visibility: 0.9 };
        } else if (key === 'shoulder_press') {
          // Clean: hip directly below shoulder. Faulty: lean back > 12°.
          const sh = lms[LM.LEFT_SHOULDER];
          lms[LM.LEFT_HIP] = faulty
            ? { x: sh.x - 0.15, y: sh.y + 0.25, z: 0, visibility: 0.9 }
            : { x: sh.x, y: sh.y + 0.25, z: 0, visibility: 0.9 };
        } else if (key === 'lunge') {
          // Clean: shoulder directly above hip. Faulty: torso forward > 15°.
          const hip = lms[LM.LEFT_HIP];
          lms[LM.LEFT_SHOULDER] = faulty
            ? { x: hip.x + 0.16, y: hip.y - 0.25, z: 0, visibility: 0.9 }
            : { x: hip.x, y: hip.y - 0.25, z: 0, visibility: 0.9 };
        }
        return { ...f, landmarks: lms };
      });
    };

    const expectedFaultId: Record<PoseModelKey, string> = {
      squat: 'squat_torso_lean',
      push_up: 'pushup_hip',
      bicep_curl: 'curl_elbow_drift',
      shoulder_press: 'press_back_lean',
      lunge: 'lunge_torso_upright',
    };

    for (const key of ALL_KEYS) {
      const engine = new RepEngine(EXERCISE_CONFIG[key]);
      const clean = exerciseSeq(key, 1, false);
      const faulty = exerciseSeq(key, 2, true);
      const out = last(run(engine, [...clean, ...faulty]));

      expect(out.repCount).toBe(3);
      expect(out.setSummary.goodReps).toBe(1);
      expect(out.setSummary.faultyReps).toBe(2);
      expect(out.setSummary.mostCommonFault?.id).toBe(expectedFaultId[key]);
      expect(out.setSummary.mostCommonFault?.count).toBe(2);
    }
  });

  it('grades shoulder_press partial lockout as counted FIX while full lockout is GOOD', () => {
    const engine = new RepEngine(EXERCISE_CONFIG.shoulder_press);
    const makePress = (angle: number): RepFrameInput => {
      const f = makeJointAngleFrame('shoulder_press', angle, 1, 0.9, 'right');
      const sh = f.landmarks[LM.LEFT_SHOULDER];
      f.landmarks[LM.LEFT_HIP] = { x: sh.x, y: sh.y + 0.25, z: 0, visibility: 0.9 };
      return f;
    };

    const frames: RepFrameInput[] = [];
    for (let i = 0; i < 5; i++) frames.push(makePress(160));
    // Partial lockout rep: down to 92°, press only to 143° (passes lenient 137°, fails strict 155°)
    for (const a of angleSweep(160, 92, 8)) frames.push(makePress(a));
    for (const a of angleSweep(92, 143, 8)) frames.push(makePress(a));
    for (let i = 0; i < 5; i++) frames.push(makePress(143));
    // Return to bottom and press to full 162° lockout
    for (const a of angleSweep(143, 92, 8)) frames.push(makePress(a));
    for (const a of angleSweep(92, 162, 8)) frames.push(makePress(a));
    for (let i = 0; i < 4; i++) frames.push(makePress(162));

    const out = last(run(engine, frames));
    expect(out.repCount).toBe(2);
    expect(out.repHistory[0].status).toBe('FIX');
    expect(out.repHistory[0].faults).toContain('depth_shoulder_press');
    expect(out.repHistory[1].status).toBe('GOOD');
  });

  it('uses ~0.5 visibility cutoff so frames at 0.52 track while 0.45 is gated', () => {
    const engine = new RepEngine(EXERCISE_CONFIG.squat);
    const passOut = engine.process({ landmarks: squatFrame(160, 0.52), aspect: 1 });
    expect(passOut.tracking).toBe(true);
    const dropOut = engine.process({ landmarks: squatFrame(160, 0.45), aspect: 1 });
    expect(dropOut.tracking).toBe(false);
    expect(dropOut.formStatus).toBe('CANT_CHECK');
  });

  it('calibrates thresholds from recorded session min/max values within bounds', () => {
    const engine = new RepEngine(EXERCISE_CONFIG.squat);
    // Simulate a user whose standing lockout reaches 158° (not 170°) and deep bottom hits 84°.
    run(engine, repSequence(84, 2));
    const calibrated = engine.calibrate({ adaptBottom: true });
    expect(calibrated.goodDownAngle).toBeLessThanOrEqual(100);
    expect(calibrated.goodDownAngle).toBeGreaterThanOrEqual(75);
    expect(calibrated.countDownAngle).toBeGreaterThan(calibrated.goodDownAngle);
    expect(calibrated.upAngle).toBeGreaterThanOrEqual(145);
    expect(calibrated.upAngle).toBeLessThanOrEqual(170);
  });

  it('never throws on malformed input', () => {
    const engine = new RepEngine(config);
    expect(() => engine.process({} as any)).not.toThrow();
    expect(() => engine.process({ landmarks: null } as any)).not.toThrow();
    const short = engine.process({ landmarks: squatFrame(85).slice(0, 10), aspect: 1 });
    expect(short.tracking).toBe(false);
    expect(short.formStatus).toBe('CANT_CHECK');
  });

  it('shows formScore 100 and CANT_CHECK before the first rep', () => {
    const engine = new RepEngine(config);
    expect(engine.snapshot().formScore).toBe(100);
    expect(engine.snapshot().formStatus).toBe('CANT_CHECK');
  });

  it('reset() clears count, side, and phase state', () => {
    const engine = new RepEngine(config);
    run(engine, repSequence(85, 2));
    expect(engine.snapshot().repCount).toBe(2);
    engine.reset();
    expect(engine.snapshot()).toMatchObject({
      repCount: 0,
      angle: null,
      formScore: 100,
      formStatus: 'CANT_CHECK',
      cue: null,
      side: null,
      tracking: false,
      lastRepResult: null,
      repHistory: [],
      setSummary: {
        totalReps: 0,
        goodReps: 0,
        faultyReps: 0,
        cantCheckReps: 0,
        mostCommonFault: null,
      },
    });
  });

  it('is deterministic: replaying a sequence yields identical outputs', () => {
    const frames = repSequence(85, 3);
    const a = run(new RepEngine(config), frames);
    const b = run(new RepEngine(config), frames);
    expect(a).toEqual(b);
  });
});

describe('RepEngine (fixture sequences)', () => {
  it.each(ALL_KEYS)('counts 3 full reps for %s', (key) => {
    const engine = new RepEngine(EXERCISE_CONFIG[key]);
    const outputs = run(engine, fullRepSequence(key, 3));
    expect(last(outputs).repCount).toBe(3);
    expect(last(outputs).tracking).toBe(true);
  });

  it.each(ALL_KEYS)('counts 0 partial reps for %s', (key) => {
    const engine = new RepEngine(EXERCISE_CONFIG[key]);
    const outputs = run(engine, partialRepSequence(key, 2));
    expect(last(outputs).repCount).toBe(0);
  });

  it.each(ALL_KEYS)('does not double-count jitter around the entry threshold for %s', (key) => {
    const config = EXERCISE_CONFIG[key];
    const engine = new RepEngine(config);

    const jitter = run(engine, jitterSequence(key, 20));
    expect(last(jitter).repCount).toBe(0);

    const center = config.downAngle + config.hysteresisDeg;
    const top = Math.min(178, config.upAngle + 15);
    const climb: RepFrameInput[] = [];
    for (const a of angleSweep(center, top, 10)) {
      climb.push(makeJointAngleFrame(key, a, DEFAULT_ASPECT));
    }
    for (let i = 0; i < 6; i++) {
      climb.push(makeJointAngleFrame(key, top, DEFAULT_ASPECT));
    }
    const afterClimb = run(engine, climb);
    const closed = last(afterClimb).repCount;
    expect(closed).toBeLessThanOrEqual(1);

    const afterRep = run(engine, fullRepSequence(key, 1));
    expect(last(afterRep).repCount).toBe(closed + 1);
  });

  it.each(ALL_KEYS)('preserves state through brief (<0.5s) hidden pause for %s', (key) => {
    const engine = new RepEngine(EXERCISE_CONFIG[key]);
    const frames = hiddenPauseSequence(key, 15);
    const outputs = run(engine, frames);

    let hiddenSeen = 0;
    for (const o of outputs) {
      if (!o.tracking) {
        hiddenSeen += 1;
        expect(o.repCount).toBe(0);
        expect(o.formStatus).toBe('CANT_CHECK');
      }
    }
    expect(hiddenSeen).toBe(15);
    expect(last(outputs).repCount).toBe(1);
  });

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
    for (const o of rightOut) {
      expect(o.side).toBe('right');
      expect(o.tracking).toBe(true);
    }
    expect(last(rightOut).repCount).toBe(4);
  });

  it('produces identical outputs when an identical mixed sequence is replayed', () => {
    const frames = mixedSequence('squat');
    const a = run(new RepEngine(EXERCISE_CONFIG.squat), frames);
    const b = run(new RepEngine(EXERCISE_CONFIG.squat), frames);
    expect(a).toEqual(b);
    expect(last(a).repCount).toBeGreaterThanOrEqual(2);
  });
});
