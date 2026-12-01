/**
 * Unit tests for technique cue generation: depth/range grading,
 * visibility-aware per-exercise posture checks, and cue prioritization.
 */
import { describe, expect, it } from 'vitest';
import {
  checkDepth,
  checkPosture,
  checkPostureWithStatus,
  gradeRepRange,
  prioritizeCues,
  type TechniqueCue,
} from '../feedback';
import { EXERCISE_CONFIG, type PoseModelKey } from '../config';
import { MediaPipeLandmarkIndex, type Landmark } from '../landmarks';

const LM = MediaPipeLandmarkIndex;
const ASPECT = 1;

function mk(x: number, y: number, visibility = 0.9): Landmark {
  return { x, y, z: 0, visibility };
}

function frame(placed: Partial<Record<number, Landmark>>, defaultVis = 0.9): Landmark[] {
  const out: Landmark[] = [];
  for (let i = 0; i < 33; i++) {
    out.push(placed[i] ?? mk(0.5, 0.5, defaultVis));
  }
  return out;
}

describe('checkDepth & gradeRepRange', () => {
  const squat = EXERCISE_CONFIG.squat; // targetDepthDeg 100

  it('emits a depth cue in the target phase when the angle is shallower than strict target', () => {
    const cue = checkDepth(108, squat, 'target');
    expect(cue).not.toBeNull();
    expect(cue!.id).toBe('depth_squat');
    expect(cue!.text).toContain('Squat deeper');
    expect(cue!.priority).toBe(2);
  });

  it('returns null when the angle meets or beats the strict target depth', () => {
    expect(checkDepth(95, squat, 'target')).toBeNull();
    expect(checkDepth(100, squat, 'target')).toBeNull();
  });

  it('returns null outside the target phase', () => {
    expect(checkDepth(120, squat, 'rest')).toBeNull();
    expect(checkDepth(120, squat, 'closing')).toBeNull();
  });

  it('checks overhead lockout for shoulder press', () => {
    const press = EXERCISE_CONFIG.shoulder_press; // targetUpDeg 155
    expect(checkDepth(142, press, 'closing')?.id).toBe('depth_shoulder_press');
    expect(checkDepth(160, press, 'closing')).toBeNull();
  });

  it.each(['squat', 'push_up', 'bicep_curl', 'lunge'] as PoseModelKey[])(
    'grades lenient shallow rep as depth fault for %s',
    (key) => {
      const cfg = EXERCISE_CONFIG[key];
      const strict = cfg.targetDepthDeg ?? cfg.downAngle;
      const shallowCue = gradeRepRange(strict + 8, cfg.upAngle + 5, cfg);
      expect(shallowCue).not.toBeNull();
      expect(shallowCue!.id).toBe(`depth_${key}`);
      expect(gradeRepRange(strict - 5, cfg.upAngle + 5, cfg)).toBeNull();
    },
  );
});

describe('checkPostureWithStatus & checkPosture', () => {
  it('squat: flags torso lean when the torso tilts far more than the femur', () => {
    const landmarks = frame({
      [LM.LEFT_SHOULDER]: mk(0.3, 0.3),
      [LM.LEFT_HIP]: mk(0.5, 0.55),
      [LM.LEFT_KNEE]: mk(0.5, 0.8),
    });
    const cue = checkPosture(landmarks, EXERCISE_CONFIG.squat, 'left', ASPECT);
    expect(cue).not.toBeNull();
    expect(cue!.id).toBe('squat_torso_lean');
    expect(cue!.text).toBe('Chest up — reduce forward lean');
  });

  it('squat: no cue when the torso tracks the femur angle', () => {
    const landmarks = frame({
      [LM.LEFT_SHOULDER]: mk(0.5, 0.3),
      [LM.LEFT_HIP]: mk(0.5, 0.55),
      [LM.LEFT_KNEE]: mk(0.65, 0.8),
    });
    const res = checkPostureWithStatus(landmarks, EXERCISE_CONFIG.squat, 'left', ASPECT);
    expect(res.cue).toBeNull();
    expect(res.cantCheckReason).toBeNull();
  });

  it('push-up: flags hip sag when shoulder–hip–knee leaves the 160–180° band', () => {
    const sagging = frame({
      [LM.LEFT_SHOULDER]: mk(0.3, 0.5),
      [LM.LEFT_HIP]: mk(0.5, 0.72),
      [LM.LEFT_KNEE]: mk(0.7, 0.6),
    });
    const cue = checkPosture(sagging, EXERCISE_CONFIG.push_up, 'left', ASPECT);
    expect(cue).not.toBeNull();
    expect(cue!.id).toBe('pushup_hip');
    expect(cue!.text).toBe('Squeeze glutes — keep hips in line');
  });

  it('push-up: no cue for a straight plank line (180°)', () => {
    const plank = frame({
      [LM.LEFT_SHOULDER]: mk(0.3, 0.5),
      [LM.LEFT_HIP]: mk(0.5, 0.55),
      [LM.LEFT_KNEE]: mk(0.7, 0.6),
    });
    expect(checkPosture(plank, EXERCISE_CONFIG.push_up, 'left', ASPECT)).toBeNull();
  });

  it('curl: flags elbow drift when upper arm swings beyond 20° from vertical', () => {
    const drifting = frame({
      [LM.LEFT_SHOULDER]: mk(0.4, 0.3),
      [LM.LEFT_ELBOW]: mk(0.55, 0.5),
    });
    const cue = checkPosture(drifting, EXERCISE_CONFIG.bicep_curl, 'left', ASPECT);
    expect(cue).not.toBeNull();
    expect(cue!.id).toBe('curl_elbow_drift');
    expect(cue!.text).toBe('Pin elbows to your sides');
  });

  it('curl: no cue when the elbow stays anchored', () => {
    const anchored = frame({
      [LM.LEFT_SHOULDER]: mk(0.4, 0.3),
      [LM.LEFT_ELBOW]: mk(0.42, 0.5),
    });
    expect(checkPosture(anchored, EXERCISE_CONFIG.bicep_curl, 'left', ASPECT)).toBeNull();
  });

  it('curl: uses the right-side landmarks when side is right', () => {
    const driftingRight = frame({
      [LM.RIGHT_SHOULDER]: mk(0.4, 0.3),
      [LM.RIGHT_ELBOW]: mk(0.55, 0.5),
    });
    const cue = checkPosture(driftingRight, EXERCISE_CONFIG.bicep_curl, 'right', ASPECT);
    expect(cue).not.toBeNull();
    expect(cue!.id).toBe('curl_elbow_drift');
  });

  it('shoulder press: flags back lean beyond 12° from vertical', () => {
    const leaning = frame({
      [LM.LEFT_SHOULDER]: mk(0.6, 0.3),
      [LM.LEFT_HIP]: mk(0.5, 0.6),
    });
    const cue = checkPosture(leaning, EXERCISE_CONFIG.shoulder_press, 'left', ASPECT);
    expect(cue).not.toBeNull();
    expect(cue!.id).toBe('press_back_lean');
    expect(cue!.text).toBe('Brace your core — stop leaning back');
  });

  it('shoulder press: no cue for an upright torso', () => {
    const upright = frame({
      [LM.LEFT_SHOULDER]: mk(0.5, 0.3),
      [LM.LEFT_HIP]: mk(0.5, 0.6),
    });
    expect(checkPosture(upright, EXERCISE_CONFIG.shoulder_press, 'left', ASPECT)).toBeNull();
  });

  it('lunge: flags forward lean beyond 15° from vertical', () => {
    const leaning = frame({
      [LM.LEFT_SHOULDER]: mk(0.6, 0.3),
      [LM.LEFT_HIP]: mk(0.5, 0.6),
    });
    const cue = checkPosture(leaning, EXERCISE_CONFIG.lunge, 'left', ASPECT);
    expect(cue).not.toBeNull();
    expect(cue!.id).toBe('lunge_torso_upright');
    expect(cue!.text).toBe('Stay upright — don\u2019t lean forward');
  });

  it('reports cantCheckReason when required posture landmarks have low visibility (never silently GOOD)', () => {
    const lowVis = frame({}, 0.1);
    const res = checkPostureWithStatus(lowVis, EXERCISE_CONFIG.squat, 'left', ASPECT);
    expect(res.cue).toBeNull();
    expect(res.cantCheckReason).toContain('not visible');
  });
});

describe('prioritizeCues', () => {
  const a: TechniqueCue = { id: 'a', text: 'A', priority: 3 };
  const b: TechniqueCue = { id: 'b', text: 'B', priority: 2 };
  const c: TechniqueCue = { id: 'c', text: 'C', priority: 2 };

  it('returns the lowest-priority-number cue (most important)', () => {
    expect(prioritizeCues([a, b])?.id).toBe('b');
  });

  it('breaks ties by array order (earliest wins)', () => {
    expect(prioritizeCues([b, c])?.id).toBe('b');
    expect(prioritizeCues([c, b])?.id).toBe('c');
  });

  it('ignores nulls', () => {
    expect(prioritizeCues([null, a, null])?.id).toBe('a');
  });

  it('returns null for all-null or empty input', () => {
    expect(prioritizeCues([null, null])).toBeNull();
    expect(prioritizeCues([])).toBeNull();
  });
});
